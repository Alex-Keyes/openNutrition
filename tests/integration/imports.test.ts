import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { call, freshDb, signUp } from '../helpers'
import { GET as list, POST as upload } from '@/app/api/v1/imports/route'
import { DELETE as undo } from '@/app/api/v1/imports/[id]/route'
import { GET as day } from '@/app/api/v1/diary/[date]/route'
import { POST as weigh } from '@/app/api/v1/body-weights/route'
import { resetRateLimits } from '@/server/ratelimit'

let h: Awaited<ReturnType<typeof freshDb>>
let alice: Awaited<ReturnType<typeof signUp>>
let bob: Awaited<ReturnType<typeof signUp>>

const CRONO = `Day,Time,Group,Food Name,Amount,Energy (kcal),Carbs (g),Fat (g),Protein (g)
2026-09-03,08:12,Breakfast,"Oats, rolled",80.00 g,303.2,54.1,5.2,10.6
2026-09-03,12:40,Lunch,Chicken breast,200.00 g,330.0,0,7.2,62
2026-09-04,19:00,Dinner,Pizza,2 slices,570,66,22,24
`
const WEIGHT = `Date,Weight (kg)
2026-09-03,82.4
2026-09-04,82.1
`
const FATSECRET = `#-------------------------------------------
# Food Diary Report - Detailed Report,"Tuesday, September 8, 2026","Tuesday, September 8, 2026"
#-------------------------------------------

#-------------------------------------------
# Period Summary
#-------------------------------------------
Daily Average,Cals ( kcal),Fat( g),Carbs( g),Prot( g)
Total,500,6,100,16
Breakfast,0,0,0,0
Lunch,250,3,50,8
Dinner,250,3,50,8
Snacks/Other,0,0,0,0

#-------------------------------------------
# Report Details
#-------------------------------------------
Date,Cals ( kcal),Fat( g),Sat( g),Carbs( g),Fiber( g),Sugar( g),Prot( g),Sod( mg),Chol( mg),Potassium( mg)

"Tuesday, September 8, 2026",500,6,1,100,4,2,16,400,0,200
 Lunch,250,3,0.5,50,2,1,8,200,0,100
  White bread,250,3,0.5,50,2,1,8,200,0,100
   80 g
 Dinner,250,3,0.5,50,2,1,8,200,0,100
  White bread,250,3,0.5,50,2,1,8,200,0,100
   80 g

Total,500,6,1,100,4,2,16,400,0,200
`
const form = (files: [string, string][], preview = false) => {
  const f = new FormData()
  for (const [name, text] of files) f.append('files', new File([text], name, { type: 'text/csv' }))
  if (preview) f.append('preview', '1')
  return f
}

beforeAll(async () => {
  h = await freshDb()
  alice = await signUp('alice')
  bob = await signUp('bob')
  resetRateLimits()
})
afterAll(() => h.close())

describe('importing another app', () => {
  it('previews without writing anything', async () => {
    const p = await call(upload, 'POST', '/x', { cookie: alice.cookie, body: form([['servings.csv', CRONO], ['weights.csv', WEIGHT], ['notes.csv', 'Date,Note\n2026-09-03,hi']], true) })
    expect(p.status).toBe(200)
    expect(p.json).toMatchObject({ app: 'cronometer', entries: 3, weights: 2, days: 2, from: '2026-09-03', to: '2026-09-04', unreadable: ['notes.csv'] })
    expect(p.json.sample[0]).toMatchObject({ meal: 'breakfast', name: 'Oats, rolled' })
    expect((await call(day, 'GET', '/x', { cookie: alice.cookie, params: { date: '2026-09-03' } })).json.meals.flatMap((m: { entries: unknown[] }) => m.entries)).toHaveLength(0)
  })

  it('imports entries into the right meals, skips weigh-ins you already have and re-imports nothing twice', async () => {
    await call(weigh, 'POST', '/x', { cookie: alice.cookie, body: { date: '2026-09-04', weightKg: 81.8 } })
    const r = await call(upload, 'POST', '/x', { cookie: alice.cookie, body: form([['servings.csv', CRONO], ['weights.csv', WEIGHT]]) })
    expect(r.status).toBe(201)
    expect(r.json.import.stats).toMatchObject({ entries: 3, weights: 1, duplicates: 1 })
    const d = (await call(day, 'GET', '/x', { cookie: alice.cookie, params: { date: '2026-09-03' } })).json
    const lunch = d.meals.find((m: { id: string }) => m.id === 'lunch')
    expect(lunch.entries[0]).toMatchObject({ name: 'Chicken breast', nutrients: { energy: 330, protein: 62 } })
    expect(d.totals.food.totals.energy).toBeCloseTo(633.2)
    const again = await call(upload, 'POST', '/x', { cookie: alice.cookie, body: form([['servings.csv', CRONO]]) })
    expect(again.json.import.stats).toMatchObject({ entries: 0, duplicates: 3 })
  })

  it('undo removes exactly what that import added, for its owner only', async () => {
    const runs = (await call(list, 'GET', '/x', { cookie: alice.cookie })).json.items
    const first = runs.find((r: { stats: { entries: number } }) => r.stats.entries === 3)
    expect((await call(undo, 'DELETE', '/x', { cookie: bob.cookie, params: { id: first.id } })).status).toBe(404)
    const u = await call(undo, 'DELETE', '/x', { cookie: alice.cookie, params: { id: first.id } })
    expect(u.json).toEqual({ entries: 3, weights: 1 })
    const d = (await call(day, 'GET', '/x', { cookie: alice.cookie, params: { date: '2026-09-04' } })).json
    expect(d.meals.flatMap((m: { entries: unknown[] }) => m.entries)).toHaveLength(0)
    // the manual weigh-in of that day was never part of the import and stays
    expect((await call(undo, 'DELETE', '/x', { cookie: alice.cookie, params: { id: first.id } })).json).toEqual({ entries: 0, weights: 0 })
  })

  it('keeps the same food eaten in two meals of one day, and still imports nothing twice', async () => {
    const r = await call(upload, 'POST', '/x', { cookie: bob.cookie, body: form([['FoodDiary_Sep.csv', FATSECRET]]) })
    expect(r.status).toBe(201)
    expect(r.json.import).toMatchObject({ app: 'fatsecret', stats: { entries: 2, duplicates: 0 } })
    const d = (await call(day, 'GET', '/x', { cookie: bob.cookie, params: { date: '2026-09-08' } })).json
    const meal = (id: string) => d.meals.find((m: { id: string }) => m.id === id).entries
    expect(meal('lunch')[0]).toMatchObject({ name: 'White bread', nutrients: { energy: 250, protein: 8 } })
    expect(meal('dinner')).toHaveLength(1)
    expect(d.totals.food.totals.energy).toBe(500)
    const again = await call(upload, 'POST', '/x', { cookie: bob.cookie, body: form([['FoodDiary_Sep.csv', FATSECRET]]) })
    expect(again.json.import.stats).toMatchObject({ entries: 0, duplicates: 2 })
  })

  it('refuses files it cannot read and requires a file', async () => {
    expect((await call(upload, 'POST', '/x', { cookie: alice.cookie, body: form([['x.csv', 'a,b\n1,2']]) })).status).toBe(400)
    expect((await call(upload, 'POST', '/x', { cookie: alice.cookie, body: new FormData() })).status).toBe(400)
  })
})
