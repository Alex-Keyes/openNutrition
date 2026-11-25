// A YAZIO diary, as the open-source yazio-exporter tool writes it (github.com/aleksandr-bogdanov/
// yazio-exporter): days.json (each day's consumed items and its per-meal totals), products.json
// (the products and recipes those items point at) and, optionally, weight.json (date -> kg).
// YAZIO itself has no export, so this is the way out of it.
//
// A product line becomes one entry with its own name, the product's nutrients per gram or ml times
// the amount eaten. What cannot be resolved that way (recipes, quick entries, a product the export
// could not fetch) still counts: the meal's total from YAZIO's own daily summary, less the products
// already taken, comes over as one "other foods" entry, so every day adds up to what YAZIO showed.
// Without products.json each meal comes over as its total. Only energy and the macros are taken;
// YAZIO's vitamins and minerals come in units this file does not state.
import type { NutrientMap } from '@/lib/nutrients/registry'
import type { FoodRow, WeightRow } from './parse'

type Json = Record<string, unknown>
const obj = (x: unknown): Json | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Json) : null)
const num = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) ? x : undefined)
const DATE = /^\d{4}-\d{2}-\d{2}$/

// YAZIO's nutrient keys -> ours (both in grams, energy in kcal)
const KEYS: [string, keyof NutrientMap & string][] = [
  ['energy.energy', 'energy'],
  ['nutrient.protein', 'protein'],
  ['nutrient.carb', 'carbohydrate'],
  ['nutrient.fat', 'fat'],
  ['nutrient.dietaryfiber', 'fibre'],
  ['nutrient.sugar', 'sugars'],
  ['nutrient.saturated', 'saturated_fat'],
]
const MACROS = ['energy', 'protein', 'carbohydrate', 'fat'] as const

function scaled(src: Json, factor: number): NutrientMap {
  const out: NutrientMap = {}
  for (const [k, code] of KEYS) {
    const v = num(src[k])
    if (v !== undefined && v >= 0) out[code] = Math.round(v * factor * 10) / 10
  }
  return out
}

/** What kind of yazio-exporter file this is, from its contents. */
export function yazioKind(data: unknown): 'days' | 'products' | 'weight' | null {
  const o = obj(data)
  if (!o) return null
  if (obj(o.products) || obj(o.recipes)) return 'products'
  const keys = Object.keys(o)
  if (!keys.length || !keys.every((k) => DATE.test(k))) return null
  const first = o[keys[0]]
  if (obj(first) && ('consumed' in obj(first)! || 'daily_summary' in obj(first)!)) return 'days'
  if (num(first) !== undefined || num(obj(first)?.value) !== undefined) return 'weight'
  return null
}

export interface YazioFiles {
  days?: unknown
  products?: unknown
  weight?: unknown
}

export function readYazio(files: YazioFiles, labels: { other: string }): { foods: FoodRow[]; weights: WeightRow[]; skipped: number } {
  const foods: FoodRow[] = []
  const weights: WeightRow[] = []
  let skipped = 0
  const products = obj(obj(files.products)?.products) ?? {}

  const days = obj(files.days) ?? {}
  for (const date of Object.keys(days).sort()) {
    const day = obj(days[date])
    if (!DATE.test(date) || !day) {
      skipped++
      continue
    }
    const consumed = obj(day.consumed)
    const summary = obj(obj(day.daily_summary)?.meals) ?? {}
    const taken: Record<string, NutrientMap> = {}
    const items = Array.isArray(consumed?.products) ? (consumed!.products as unknown[]) : []
    for (const raw of items) {
      const it = obj(raw)
      const p = obj(products[String(it?.product_id ?? '')])
      const amount = num(it?.amount)
      const per = obj(p?.nutrients)
      // not resolvable here: the meal's remainder below picks it up
      if (!it || !p || !per || amount === undefined || amount <= 0 || num(per['energy.energy']) === undefined) continue
      const meal = typeof it.daytime === 'string' ? it.daytime : null
      const nutrients = scaled(per, amount)
      const unit = p.base_unit === 'ml' ? 'ml' : 'g'
      const qty = num(it.serving_quantity)
      const serving = typeof it.serving === 'string' && it.serving !== 'gram' && it.serving !== 'milliliter' && qty ? `${qty} × ${it.serving}` : `${Math.round(amount)} ${unit}`
      const brand = typeof p.producer === 'string' && p.producer.trim() ? ` (${p.producer.trim()})` : ''
      foods.push({ date, meal, name: String(p.name ?? 'YAZIO').trim().slice(0, 160) + brand, amount: serving, nutrients })
      const sum = (taken[meal ?? ''] ??= {})
      for (const k of MACROS) if (nutrients[k] !== undefined) sum[k] = (sum[k] ?? 0) + nutrients[k]!
    }
    // what YAZIO counted for each meal that the products above do not explain
    for (const meal of Object.keys(summary)) {
      const total = obj(obj(summary[meal])?.nutrients)
      if (!total) continue
      const all = scaled(total, 1)
      const rest: NutrientMap = {}
      for (const k of MACROS) {
        if (all[k] === undefined) continue
        const left = all[k]! - (taken[meal]?.[k] ?? 0)
        // rounding in YAZIO's own totals: a few kcal or a gram is not a forgotten food
        if (left > (k === 'energy' ? 5 : 1)) rest[k] = Math.round(left * 10) / 10
      }
      if (rest.energy !== undefined) foods.push({ date, meal, name: labels.other, amount: null, nutrients: rest })
    }
  }

  // YAZIO repeats the last weigh-in on every later day: only a change is a weigh-in
  const w = obj(files.weight) ?? {}
  let last: number | undefined
  for (const date of Object.keys(w).sort()) {
    const kg = num(w[date]) ?? num(obj(w[date])?.value)
    if (!DATE.test(date) || kg === undefined || kg < 20 || kg > 400) {
      skipped++
      continue
    }
    if (last !== undefined && Math.abs(kg - last) < 0.005) continue
    last = kg
    weights.push({ date, kg: Math.round(kg * 100) / 100 })
  }

  return { foods, weights, skipped }
}
