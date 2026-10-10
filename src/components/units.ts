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
