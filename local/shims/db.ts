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

export async function createDb(): Promise<DbHandle> {
  onStep('opening')
  const fresh = !(await exists())
  let loadDataDir: Blob | undefined
  if (fresh) {
    onStep('catalogue')
    loadDataDir = (await seed()) ?? undefined
  }
  const client = new PGlite({ dataDir: DATA_DIR, extensions: { pg_trgm }, ...(loadDataDir ? { loadDataDir } : {}) })
  await client.waitReady
  const db = drizzle(client, { schema }) as unknown as Db
  onStep('migrating')
  await migrate(db)
  onStep('ready')
  return { db, close: () => client.close() }
}

const g = globalThis as unknown as { __onDb?: Promise<DbHandle> }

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
