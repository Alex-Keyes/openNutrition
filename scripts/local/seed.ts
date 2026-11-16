// The catalogue for the on-phone app, as a ready-made database: migrate a PGlite, fill it with the
// public-domain data (the bundled seed, and USDA SR Legacy and FNDDS when their downloads are in
// imports/), and pack its data directory. The phone unpacks it on the first start.
//
// Only data that may be passed on goes in: USDA FoodData Central and NIH DSLD are US government
// works. The Swiss database is not bundled (docs/data-sources.md), Open Food Facts is asked online.
//   DATABASE_URL=pglite:<dir> SEED_OUT=<file.tar.gz> tsx scripts/local/seed.ts
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const url = process.env.DATABASE_URL ?? ''
const out = process.env.SEED_OUT
if (!url.startsWith('pglite:') || url === 'pglite:memory' || !out) {
  console.error('DATABASE_URL=pglite:<dir> and SEED_OUT=<file> are needed')
  process.exit(1)
}
const dir = url.slice('pglite:'.length)
const run = (script: string, ...args: string[]) => execFileSync('npx', ['tsx', script, ...args], { stdio: 'inherit', env: process.env })

// each script opens the database, migrates if needed, and closes it again: one at a time
// SEED_KEEP=1 packs a database that is already filled (after a failed run)
const filled = process.env.SEED_KEEP === '1'
if (!filled) run('scripts/seed.ts')
const imports = path.join(process.cwd(), 'imports')
if (!filled && existsSync(imports)) {
  const files = await readdir(imports)
  for (const f of files.filter((f) => /^FoodData_Central_sr_legacy.*\.json(\.gz)?$/.test(f) || /^surveyDownload\.json(\.gz)?$/.test(f) || /^FoodData_Central_survey.*\.json(\.gz)?$/.test(f))) {
    console.log(`\n${f}`)
    run('scripts/import/usda.ts', path.join(imports, f))
  }
}

const { PGlite } = await import('@electric-sql/pglite')
const { pg_trgm } = await import('@electric-sql/pglite/contrib/pg_trgm')
const pg = new PGlite({ dataDir: dir, extensions: { pg_trgm } })
await pg.waitReady
// nobody's account, session or setting may travel in the seed
const users = await pg.query<{ n: number }>('select count(*)::int as n from users')
if (users.rows[0].n !== 0) throw new Error('the seed database has users in it')
const foods = await pg.query<{ n: number }>('select count(*)::int as n from foods')
const supps = await pg.query<{ n: number }>('select count(*)::int as n from supplements')
// one statement per call: VACUUM refuses to share a transaction
for (const sql of ['VACUUM FULL', 'ANALYZE', 'CHECKPOINT']) await pg.query(sql)
const tar = await pg.dumpDataDir('gzip')
await writeFile(out, Buffer.from(await tar.arrayBuffer()))
await pg.close()
console.log(`\nseed: ${foods.rows[0].n} foods, ${supps.rows[0].n} supplements, ${(tar.size / 1e6).toFixed(1)} MB -> ${out}`)
