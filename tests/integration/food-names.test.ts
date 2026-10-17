import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { call, freshDb, signUp } from '../helpers'
import { POST as add } from '@/app/api/v1/diary/entries/route'
import { PATCH as patchMe } from '@/app/api/v1/me/route'
import { foods } from '@/db/schema'
import { upsertFoods } from '@/modules/foods/service'
import type { NormalizedFood } from '@/modules/sources/types'

let h: Awaited<ReturnType<typeof freshDb>>
let anne: Awaited<ReturnType<typeof signUp>>
let id: string
beforeAll(async () => {
  h = await freshDb()
  anne = await signUp('anne')
  await call(patchMe, 'PATCH', '/x', { cookie: anne.cookie, body: { locale: 'fr' } })
  const [r] = await upsertFoods(h.db, [{ source: 'swiss', sourceId: '100', name: 'Pouletbrust, roh', brand: null, category: null, barcode: null, barcodeAliases: [], basisUnit: 'g', nutrients: { energy: 110, protein: 23 }, nutrientFlags: {}, density: null, servings: [], defaultServingId: null, packageQuantity: null, packageUnit: null, ingredientsText: null, imageUrl: null, imageLicense: null, license: 'FSVO', attribution: 'FSVO', sourceUrl: null, language: 'de', qualityFlags: [], sourceUpdatedAt: null } as NormalizedFood])
  id = r.id
  await h.db.update(foods).set({ names: { fr: 'Poulet, blanc, cru' } }).where(eq(foods.id, id))
})
afterAll(() => h.close())

describe('names in the diary', () => {
  it('a French user logs the French name; the food keeps its German one', async () => {
    const r = await call(add, 'POST', '/x', { cookie: anne.cookie, body: { date: '2026-10-17', mealSlot: 'lunch', foodId: id, amount: 150, unit: 'g' } })
    expect(r.status).toBe(201)
    expect(r.json.entry.name).toBe('Poulet, blanc, cru')
    const [f] = await h.db.select().from(foods).where(eq(foods.id, id))
    expect(f.name).toBe('Pouletbrust, roh')
  })
})
