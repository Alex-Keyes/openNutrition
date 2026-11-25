// "You had this breakfast three days in a row: save it as a meal?" A meal counts as the same when
// it holds the same foods in the same amounts (the order does not matter), and it is offered
// only while no saved meal holds exactly that already.

export interface MealItemLike {
  foodId: string | null
  recipeId: string | null
  name: string
  amount: number
  unit: string
  pending?: boolean
}

/** The meal's contents as one comparable string, '' for an empty meal. */
export function mealSignature(items: readonly MealItemLike[]): string {
  return items
    .filter((i) => !i.pending)
    .map((i) => `${i.foodId ?? (i.recipeId ? 'r:' + i.recipeId : 'n:' + i.name.trim().toLowerCase())}|${Math.round(i.amount * 100) / 100}|${i.unit}`)
    .sort()
    .join('\n')
}

/** Same contents on this day and the two before it, and not saved yet. */
export function repeatedMeal(today: readonly MealItemLike[], before: (readonly MealItemLike[] | undefined)[], saved: readonly (readonly MealItemLike[])[]): string | null {
  const sig = mealSignature(today)
  if (!sig || before.length < 2) return null
  if (!before.every((b) => b && mealSignature(b) === sig)) return null
  if (saved.some((s) => mealSignature(s) === sig)) return null
  return sig
}

/** A short, stable key for a signature (for remembering a "no thanks"). */
export function signatureKey(sig: string): string {
  let h = 5381
  for (let i = 0; i < sig.length; i++) h = ((h << 5) + h + sig.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
