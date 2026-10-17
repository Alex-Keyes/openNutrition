import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { call, freshDb, signUp } from '../helpers'
import { PATCH as patchMe } from '@/app/api/v1/me/route'
import { idempotencyKeys } from '@/db/schema'
import { weeklyTick, weekSummary } from '@/modules/push/service'

let h: Awaited<ReturnType<typeof freshDb>>
let alice: Awaited<ReturnType<typeof signUp>>
beforeAll(async () => {
  h = await freshDb()
  alice = await signUp('alice')
  await call(patchMe, 'PATCH', '/x', { cookie: alice.cookie, body: { settings: { weeklySummary: true, timezone: 'Europe/Zurich' } } })
})
afterAll(() => h.close())

describe('weekly summary', () => {
  it('counts logged days, averages them only, and protein days against that day\'s target', () => {
    const s = weekSummary([
      { date: '1', kcal: 2000, protein: 170, proteinTarget: 180 },
      { date: '2', kcal: 2400, protein: 120, proteinTarget: 180 },
      { date: '3', kcal: null, protein: null, proteinTarget: 180 },
      { date: '4', kcal: 2200, protein: 190, proteinTarget: null },
    ])
    expect(s).toEqual({ logged: 3, of: 4, avgKcal: 2200, proteinHit: 1, proteinDays: 2 })
  })
  it('goes out once on Sunday evening local time, never on other days', async () => {
    const claimed = async () => (await h.db.select().from(idempotencyKeys).where(and(eq(idempotencyKeys.userId, alice.id), eq(idempotencyKeys.key, 'push:week:2026-10-18')))).length
    await weeklyTick(h.db, new Date('2026-10-17T17:30:00Z')) // Saturday 19:30 in Zurich
    await weeklyTick(h.db, new Date('2026-10-18T16:30:00Z')) // Sunday 18:30
    expect(await claimed()).toBe(0)
    await weeklyTick(h.db, new Date('2026-10-18T17:30:00Z')) // Sunday 19:30
    await weeklyTick(h.db, new Date('2026-10-18T17:45:00Z'))
    expect(await claimed()).toBe(1)
  })
})
