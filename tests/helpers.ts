import { createDb, setDbForTests, type Db } from '@/db'

/** Fresh in-memory PGlite with all migrations applied, installed as the process db. */
export async function freshDb(): Promise<{ db: Db; close: () => Promise<void> }> {
  const h = await createDb('pglite:memory', { migrate: true })
  setDbForTests(h)
  return {
    db: h.db,
    close: async () => {
      setDbForTests(undefined)
      await h.close()
    },
  }
}
