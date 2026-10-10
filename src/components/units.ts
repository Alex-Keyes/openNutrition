// Which units the user can pick for a food, in the order they appear.
import type { NutritionBasis } from '@/lib/nutrients/calc'
import type { T } from '@/i18n'

export interface UnitOption {
  value: string
  label: string
}

export function unitOptions(b: NutritionBasis, t: T, imperial: boolean): UnitOption[] {
  const out: UnitOption[] = []
  for (const s of b.servings ?? []) {
    const label = s.unit === 'serving' ? s.label : `${s.label} (${round(s.quantity)} ${s.unit})`
    out.push({ value: `serving:${s.id}`, label })
  }
  if (b.packageQuantity) out.push({ value: 'package', label: `${t('food.packageUnit')} (${round(b.packageQuantity.quantity)} ${b.packageQuantity.unit})` })
  const mass = b.basisUnit === 'g' || (b.basisUnit === 'ml' && b.density) || (b.basisUnit === 'serving' && b.servings?.some((s) => s.unit === 'g'))
  const vol = b.basisUnit === 'ml' || (b.basisUnit === 'g' && b.density) || (b.basisUnit === 'serving' && b.servings?.some((s) => s.unit === 'ml'))
  const massUnits = imperial ? ['oz', 'lb', 'g'] : ['g', 'kg', 'oz']
  const volUnits = imperial ? ['fl_oz', 'cup', 'tbsp', 'tsp', 'ml'] : ['ml', 'l', 'cup', 'tbsp', 'tsp', 'fl_oz']
  const names: Record<string, string> = { fl_oz: 'fl oz', tbsp: 'tbsp', tsp: 'tsp' }
  const first: UnitOption[] = []
  if (b.basisUnit !== 'ml' && mass) massUnits.forEach((u) => first.push({ value: u, label: names[u] ?? u }))
  if (vol) volUnits.forEach((u) => first.push({ value: u, label: names[u] ?? u }))
  if (b.basisUnit === 'ml' && mass) massUnits.forEach((u) => first.push({ value: u, label: names[u] ?? u }))
  return b.basisUnit === 'serving' ? [...out, ...first] : [...first, ...out]
}

function round(n: number) {
  return Math.round(n * 10) / 10
}

/** A sensible first amount: one default serving if there is one, else 100 g/ml. */
export function defaultAmount(b: NutritionBasis, imperial: boolean): { amount: number; unit: string } {
  const s = (b.servings ?? []).find((x) => x.id === b.defaultServingId) ?? b.servings?.[0]
  if (s) return { amount: 1, unit: `serving:${s.id}` }
  if (b.basisUnit === 'ml') return imperial ? { amount: 8, unit: 'fl_oz' } : { amount: 100, unit: 'ml' }
  return imperial ? { amount: 3.5, unit: 'oz' } : { amount: 100, unit: 'g' }
}

const MASS: Record<string, number> = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 }
const VOL: Record<string, number> = { ml: 1, l: 1000, fl_oz: 29.5735295625, cup: 236.5882365, tbsp: 14.78676478125, tsp: 4.92892159375 }

/** The amount as a quantity in g, ml or servings, or null when it cannot be told. */
function toBase(b: NutritionBasis, amount: number, unit: string): { q: number; dim: 'g' | 'ml' | 'serving' } | null {
  if (unit.startsWith('serving:')) {
    const s = b.servings?.find((x) => `serving:${x.id}` === unit)
    if (!s) return null
    return { q: s.quantity * amount, dim: s.unit as 'g' | 'ml' | 'serving' }
  }
  if (unit === 'package' && b.packageQuantity) return { q: b.packageQuantity.quantity * amount, dim: b.packageQuantity.unit as 'g' | 'ml' }
  if (MASS[unit]) return { q: MASS[unit] * amount, dim: 'g' }
  if (VOL[unit]) return { q: VOL[unit] * amount, dim: 'ml' }
  return null
}

/** Round to what a person would type: whole grams, quarter servings, one decimal for the rest. */
export function niceAmount(v: number, unit: string): number {
  if (unit === 'g' || unit === 'ml') return Math.max(1, Math.round(v))
  if (unit.startsWith('serving:') || unit === 'package') return Math.max(0.25, Math.round(v * 4) / 4)
  return Math.max(0.1, Math.round(v * 10) / 10)
}

/**
 * Switching the unit keeps the same quantity (1 cup of milk stays 249 g, not 1 g). When the two
 * units cannot be related (grams of a drink without a density), the new unit starts at its default.
 */
export function convertAmount(b: NutritionBasis, amount: number | null, from: string, to: string, imperial: boolean): number {
  const fallback = () => (to.startsWith('serving:') || to === 'package' ? 1 : to === 'g' || to === 'ml' ? 100 : to === 'kg' || to === 'l' ? 0.1 : imperial || to === 'oz' || to === 'fl_oz' ? 4 : 1)
  if (!amount) return fallback()
  const base = toBase(b, amount, from)
  const unitBase = toBase(b, 1, to)
  if (!base || !unitBase) return fallback()
  let q = base.q
  if (base.dim !== unitBase.dim) {
    if (base.dim === 'serving' || unitBase.dim === 'serving' || !b.density) return fallback()
    q = base.dim === 'g' ? q / b.density : q * b.density // density is g per ml
  }
  return niceAmount(q / unitBase.q, to)
}

/** How much one tap on the stepper adds, by unit. */
export function stepFor(unit: string): number {
  if (unit === 'g' || unit === 'ml') return 10
  if (unit === 'kg' || unit === 'l') return 0.1
  if (unit.startsWith('serving:') || unit === 'package') return 0.5
  return 0.5
}

/** One-tap amounts for the chosen unit. */
export function quickAmounts(unit: string): number[] {
  if (unit === 'g') return [50, 100, 150, 200, 300]
  if (unit === 'ml') return [100, 200, 250, 330, 500]
  if (unit.startsWith('serving:') || unit === 'package') return [0.5, 1, 1.5, 2, 3]
  if (unit === 'oz' || unit === 'fl_oz') return [1, 2, 4, 8, 12]
  return []
}
