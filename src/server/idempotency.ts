// Idempotency-Key support for the writes the offline outbox retries. The first answer to a key
// is stored and replayed for every repeat, so a request that reached the server before the
// connection dropped never logs the same food twice.
import { and, eq, lt } from 'drizzle-orm'
import type { Db } from '@/db'
import { idempotencyKeys } from '@/db/schema'
import { HttpError } from './http'

const KEEP_MS = 7 * 86_400_000

export async function once(req: Request, db: Db, userId: string, run: () => Promise<Response>): Promise<Response> {
  const key = req.headers.get('idempotency-key')?.trim()
  if (!key) return run()
  if (key.length > 100) throw new HttpError(400, 'invalid_idempotency_key', 'The Idempotency-Key is too long')
  const [hit] = await db.select().from(idempotencyKeys).where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.key, key))).limit(1)
  if (hit) return new Response(JSON.stringify(hit.response), { status: hit.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'idempotent-replay': 'true' } })
  const res = await run()
  // only successes are remembered: a failed attempt may be retried and succeed
  if (res.ok) {
    const data = await res.clone().json().catch(() => null)
    await db.insert(idempotencyKeys).values({ userId, key, status: res.status, response: data }).onConflictDoNothing()
    if (Math.random() < 0.02) await db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, new Date(Date.now() - KEEP_MS))).catch(() => {})
  }
  return res
}
