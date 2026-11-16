// src/db/index.ts for the on-phone build: PGlite (Postgres as WebAssembly) kept in IndexedDB.
//
// First start: the catalogue arrives as a ready-made database (seed.tar.gz, built by
// scripts/local/build.mjs), so nothing has to be imported on the phone. Every start after that
// runs the migrations a newer app brought along; the person's data stays where it is.
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { drizzle } from 'drizzle-orm/pglite'
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import * as schema from '../../src/db/schema'
import { MIGRATIONS } from '../migrations.gen'
import { sha256 } from './crypto'
import { LocalBuffer } from './buffer'

export type Db = PostgresJsDatabase<typeof schema>

interface DbHandle {
  db: Db
  close: () => Promise<void>
}

const NAME = 'opennutrition'
const DATA_DIR = `idb://${NAME}`

/** How far the start has come, for the page's first screen. */
export type BootStep = 'opening' | 'catalogue' | 'migrating' | 'ready'
let onStep: (s: BootStep) => void = () => {}
export function onBootStep(fn: (s: BootStep) => void) {
  onStep = fn
}

async function exists(): Promise<boolean> {
  try {
    const all = await indexedDB.databases()
    return all.some((d) => d.name?.includes(NAME) && !d.name.includes('files'))
  } catch {
    // a web view without indexedDB.databases(): assume it exists, so nothing is ever overwritten
    return true
  }
}

async function seed(): Promise<Blob | null> {
  try {
    const res = await fetch(new URL('../seed.tar.gz', import.meta.url))
    return res.ok ? await res.blob() : null
  } catch {
    return null
  }
}

/** The same bookkeeping as drizzle's migrator, with the SQL from the bundle instead of a folder. */
async function migrate(db: Db) {
  const migrations = MIGRATIONS.map((m) => ({
    sql: m.sql.split('--> statement-breakpoint'),
    bps: true,
    folderMillis: m.when,
    hash: LocalBuffer.from(sha256(new TextEncoder().encode(m.sql))).toString('hex'),
  }))
  const d = db as unknown as { dialect: { migrate: (m: unknown, session: unknown, config: object) => Promise<void> }; session: unknown }
  await d.dialect.migrate(migrations, d.session, {})
}

let current: PGlite | null = null

async function open(loadDataDir?: Blob): Promise<DbHandle> {
  const client = new PGlite({ dataDir: DATA_DIR, extensions: { pg_trgm }, ...(loadDataDir ? { loadDataDir } : {}) })
  await client.waitReady
  current = client
  const db = drizzle(client, { schema }) as unknown as Db
  onStep('migrating')
  await migrate(db)
  onStep('ready')
  return {
    db,
    close: async () => {
      if (current === client) current = null
      await client.close()
    },
  }
}

export async function createDb(): Promise<DbHandle> {
  onStep('opening')
  const fresh = !(await exists())
  let loadDataDir: Blob | undefined
  if (fresh) {
    onStep('catalogue')
    loadDataDir = (await seed()) ?? undefined
  }
  return open(loadDataDir)
}

const g = globalThis as unknown as { __onDb?: Promise<DbHandle> }

/** Everything on this phone as one file: the database's data directory, packed. */
export async function backup(): Promise<Blob> {
  await getDb()
  if (!current) throw new Error('the database is not open')
  await current.exec('CHECKPOINT')
  return current.dumpDataDir('gzip')
}

function deleteDatabases(): Promise<void[]> {
  return indexedDB.databases().then((all) =>
    Promise.all(
      all
        .filter((d) => d.name?.includes(NAME) && !d.name.includes('files'))
        .map(
          (d) =>
            new Promise<void>((resolve, reject) => {
              const req = indexedDB.deleteDatabase(d.name!)
              req.onsuccess = () => resolve()
              req.onerror = () => reject(req.error)
              req.onblocked = () => reject(new Error('the database is still in use'))
            }),
        ),
    ),
  )
}

/**
 * Replace what is on this phone with a backup. The file is opened in memory first: only a
 * database that starts and has openNutrition's tables in it may replace the real one.
 */
/** A gzip that unpacks without error and holds a Postgres data directory (its PG_VERSION file). */
async function looksLikeBackup(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (head[0] !== 0x1f || head[1] !== 0x8b) return false
  const mark = new TextEncoder().encode('PG_VERSION')
  let found = false
  let carry = new Uint8Array(0)
  try {
    const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (found) continue
      // a name may sit across two chunks: keep the last few bytes of the one before
      const buf = new Uint8Array(carry.length + value.length)
      buf.set(carry)
      buf.set(value, carry.length)
      outer: for (let i = 0; i + mark.length <= buf.length; i++) {
        for (let j = 0; j < mark.length; j++) if (buf[i + j] !== mark[j]) continue outer
        found = true
        break
      }
      carry = buf.slice(Math.max(0, buf.length - mark.length))
    }
  } catch {
    return false
  }
  return found
}

export async function restore(file: Blob): Promise<void> {
  // PGlite is only handed something that is at least a packed data directory
  if (!(await looksLikeBackup(file))) throw new Error('not_a_backup')
  let probe: PGlite | null = null
  try {
    probe = new PGlite({ extensions: { pg_trgm }, loadDataDir: file })
    await probe.waitReady
    await probe.query('select 1 from users limit 1')
    await probe.query('select 1 from diary_entries limit 1')
  } catch {
    throw new Error('not_a_backup')
  } finally {
    await probe?.close().catch(() => {})
  }
  const old = g.__onDb
  g.__onDb = undefined
  if (old) await (await old).close().catch(() => {})
  await deleteDatabases()
  g.__onDb = open(file).catch((e) => {
    g.__onDb = undefined
    throw e
  })
  await g.__onDb
}

export function getDb(): Promise<Db> {
  g.__onDb ??= createDb().catch((e) => {
    g.__onDb = undefined
    throw e
  })
  return g.__onDb.then((h) => h.db)
}

export function setDbForTests(handle: DbHandle | undefined) {
  g.__onDb = handle ? Promise.resolve(handle) : undefined
}

export { schema }
