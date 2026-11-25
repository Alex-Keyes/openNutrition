import { describe, expect, it } from 'vitest'
import { readYazio, yazioKind } from '@/lib/import/yazio'

const days = {
  '2026-01-05': {
    consumed: {
      products: [
        { daytime: 'breakfast', product_id: 'oats', amount: 50, serving: 'gram', serving_quantity: 50 },
        { daytime: 'breakfast', product_id: 'gone', amount: 30, serving: 'gram', serving_quantity: 30 },
      ],
      recipe_portions: [{ daytime: 'dinner', recipe_id: 'r1', portion_count: 1 }],
      simple_products: [],
    },
    daily_summary: {
      meals: {
        breakfast: { nutrients: { 'energy.energy': 300, 'nutrient.protein': 10, 'nutrient.carb': 40, 'nutrient.fat': 8 } },
        dinner: { nutrients: { 'energy.energy': 650, 'nutrient.protein': 30, 'nutrient.carb': 70, 'nutrient.fat': 20 } },
        snack: { nutrients: { 'energy.energy': 0 } },
      },
    },
  },
}
const products = { products: { oats: { name: 'Oats', producer: 'Migros', base_unit: 'g', nutrients: { 'energy.energy': 3.7, 'nutrient.protein': 0.13, 'nutrient.carb': 0.6, 'nutrient.fat': 0.07 } } }, recipes: {} }

describe('YAZIO import', () => {
  it('tells the three files apart', () => {
    expect(yazioKind(days)).toBe('days')
    expect(yazioKind(products)).toBe('products')
    expect(yazioKind({ '2026-01-05': 80.2 })).toBe('weight')
    expect(yazioKind({ hello: 1 })).toBeNull()
    expect(yazioKind([1, 2])).toBeNull()
  })
  it('turns products into entries and keeps each meal at YAZIO\'s total', () => {
    const r = readYazio({ days, products }, { other: 'Other' })
    const oats = r.foods.find((f) => f.name === 'Oats (Migros)')!
    expect(oats).toMatchObject({ date: '2026-01-05', meal: 'breakfast', amount: '50 g', nutrients: { energy: 185, protein: 6.5, carbohydrate: 30, fat: 3.5 } })
    const restBreakfast = r.foods.find((f) => f.meal === 'breakfast' && f.name === 'Other')!
    expect(restBreakfast.nutrients.energy).toBe(115)
    const dinner = r.foods.find((f) => f.meal === 'dinner')!
    expect(dinner).toMatchObject({ name: 'Other', nutrients: { energy: 650, protein: 30 } })
    expect(r.foods.some((f) => f.meal === 'snack')).toBe(false)
  })
  it('without products.json each meal comes over as its total', () => {
    const r = readYazio({ days }, { other: 'Other' })
    expect(r.foods.map((f) => [f.meal, f.nutrients.energy])).toEqual([['breakfast', 300], ['dinner', 650]])
  })
  it('keeps only weigh-ins that change', () => {
    const r = readYazio({ weight: { '2026-01-01': 80, '2026-01-02': 80, '2026-01-03': 79.6, '2026-01-04': 79.6, '2026-01-05': 'x' } }, { other: 'Other' })
    expect(r.weights).toEqual([{ date: '2026-01-01', kg: 80 }, { date: '2026-01-03', kg: 79.6 }])
    expect(r.skipped).toBe(1)
  })
})
