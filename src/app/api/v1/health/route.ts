import { sql } from 'drizzle-orm'
import { getDb } from '@/db'
import { json } from '@/server/http'

export async function GET() {
  try {
    const db = await getDb()
    await db.execute(sql`select 1`)
    return json({ ok: true })
  } catch {
    return json({ ok: false }, { status: 503 })
  }
}
