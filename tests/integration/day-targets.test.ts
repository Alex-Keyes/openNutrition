import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { call, freshDb, signUp } from '../helpers'
import { GET as getTargets, PUT as putTargets } from '@/app/api/v1/me/targets/route'
import { GET as history } from '@/app/api/v1/analytics/history/route'
import { PATCH as patchMe } from '@/app/api/v1/me/route'

let h: Awaited<ReturnType<typeof freshDb>>
let alice: Awaited<ReturnType<typeof signUp>>
beforeAll(async () => {
  h = await freshDb()
  alice = await signUp('alice')
  await call(putTargets, 'PUT', '/x', { cookie: alice.cookie, body: { effectiveFrom: '2026-10-01', targets: { energy: 2500, protein: 170, carbohydrate: 280, fat: 80 } } })
  await call(patchMe, 'PATCH', '/x', { cookie: alice.cookie, body: { settings: { dayTargets: { enabled: true, source: 'weekdays', weekdays: [1, 3, 5], extraKcal: 200 } } } })
})
afterAll(() => h.close())

describe('training-day targets through the API', () => {
  it('a Monday is a training day, a Sunday a rest day; the base stays what was set', async () => {
    const mon = await call(getTargets, 'GET', '/x?date=2026-10-19', { cookie: alice.cookie })
    expect(mon.json.current).toMatchObject({ energy: 2700, carbohydrate: 330, protein: 170 })
    expect(mon.json.base).toMatchObject({ energy: 2500 })
    expect(mon.json.day).toEqual({ training: true, delta: 200 })
    const sun = await call(getTargets, 'GET', '/x?date=2026-10-18', { cookie: alice.cookie })
    expect(sun.json.day).toEqual({ training: false, delta: -150 })
  })
  it('history judges each day by its own target', async () => {
    const r = await call(history, 'GET', '/x?from=2026-10-12&to=2026-10-18', { cookie: alice.cookie })
    const energy = r.json.days.map((d: { targets: { energy: number } }) => d.targets.energy)
    expect(energy).toEqual([2700, 2350, 2700, 2350, 2700, 2350, 2350])
    expect(energy.reduce((a: number, b: number) => a + b, 0)).toBe(7 * 2500)
  })
})
