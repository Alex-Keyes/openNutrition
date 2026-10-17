// Recipes: nutrition calculated from ingredients, never typed in.

import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { recipeIngredients, recipes, type FoodSnapshot } from '@/db/schema'
import { computeRecipe, nutrientsFor, type RecipeResult } from '@/lib/nutrients/calc'
import { HttpError, notFound } from '@/server/http'
import { fetchPublicText } from '@/server/publicFetch'
import { parseIngredientLine, recipeFromHtml } from '@/lib/import/recipe'
import { foodDto, getFood, searchFoods, type SearchInput } from '../foods/service'
import { basisFromSnapshot, snapshotFromFood } from '../diary/snapshot'

export type Recipe = typeof recipes.$inferSelect
export type RecipeIngredient = typeof recipeIngredients.$inferSelect

export const recipeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  servings: z.number().positive().max(100),
  cookedWeightG: z.number().positive().max(100000).nullish(),
  notes: z.string().max(4000).nullish(),
  ingredients: z
    .array(z.object({ foodId: z.uuid(), amount: z.number().positive().max(100000), unit: z.string().min(1).max(40) }))
    .min(1)
    .max(60),
})

async function buildIngredients(db: Db, userId: string, recipeId: string, list: z.infer<typeof recipeSchema>['ingredients']) {
  const rows = []
  for (const [i, ing] of list.entries()) {
    const food = await getFood(db, userId, ing.foodId)
    const snapshot = snapshotFromFood(food)
    // validates the unit against this food (throws ConversionError -> 422)
    nutrientsFor(basisFromSnapshot(snapshot), { amount: ing.amount, unit: ing.unit })
    rows.push({ recipeId, position: i, foodId: food.id, amount: ing.amount, unit: ing.unit, snapshot })
  }
  return rows
}

export function recipeNutrition(r: Recipe, ings: RecipeIngredient[]): RecipeResult {
  return computeRecipe(
    ings.map((i) => ({ food: basisFromSnapshot(i.snapshot), quantity: { amount: i.amount, unit: i.unit } })),
    { servings: r.servings, cookedWeightG: r.cookedWeightG },
  )
}

export async function createRecipe(db: Db, userId: string, input: z.infer<typeof recipeSchema>) {
  return db.transaction(async (tx) => {
    const [r] = await tx
      .insert(recipes)
      .values({ userId, name: input.name, servings: input.servings, cookedWeightG: input.cookedWeightG ?? null, notes: input.notes ?? null })
      .returning()
    const rows = await buildIngredients(tx as unknown as Db, userId, r.id, input.ingredients)
    await tx.insert(recipeIngredients).values(rows)
    return r
  })
}

export async function updateRecipe(db: Db, userId: string, id: string, input: z.infer<typeof recipeSchema>) {
  await getOwnRecipe(db, userId, id)
  return db.transaction(async (tx) => {
    const [r] = await tx
      .update(recipes)
      .set({ name: input.name, servings: input.servings, cookedWeightG: input.cookedWeightG ?? null, notes: input.notes ?? null, updatedAt: new Date() })
      .where(and(eq(recipes.id, id), eq(recipes.userId, userId)))
      .returning()
    await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id))
    await tx.insert(recipeIngredients).values(await buildIngredients(tx as unknown as Db, userId, id, input.ingredients))
    return r
  })
}

export async function getOwnRecipe(db: Db, userId: string, id: string): Promise<{ recipe: Recipe; ingredients: RecipeIngredient[] }> {
  if (!z.uuid().safeParse(id).success) throw notFound('recipe')
  const [recipe] = await db.select().from(recipes).where(and(eq(recipes.id, id), eq(recipes.userId, userId))).limit(1)
  if (!recipe) throw notFound('recipe')
  const ingredients = await db.select().from(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).orderBy(asc(recipeIngredients.position))
  return { recipe, ingredients }
}

export async function listRecipes(db: Db, userId: string) {
  const rs = await db.select().from(recipes).where(eq(recipes.userId, userId)).orderBy(desc(recipes.updatedAt))
  if (!rs.length) return []
  const ings = await db.select().from(recipeIngredients).where(inArray(recipeIngredients.recipeId, rs.map((r) => r.id)))
  return rs.map((r) => {
    const own = ings.filter((i) => i.recipeId === r.id).sort((a, b) => a.position - b.position)
    return recipeDto(r, own)
  })
}

export async function deleteRecipe(db: Db, userId: string, id: string) {
  await getOwnRecipe(db, userId, id)
  await db.delete(recipes).where(and(eq(recipes.id, id), eq(recipes.userId, userId)))
}

export function recipeDto(r: Recipe, ings: RecipeIngredient[]) {
  const n = recipeNutrition(r, ings)
  return {
    ...r,
    ingredients: ings.map((i) => ({ id: i.id, foodId: i.foodId, amount: i.amount, unit: i.unit, name: i.snapshot.name, brand: i.snapshot.brand, snapshot: i.snapshot })),
    nutrition: { total: n.total, perServing: n.perServing, flags: n.flags, missing: n.missing, rawWeightG: n.rawWeightG, weightG: n.weightG },
  }
}

/** A recipe frozen as a loggable snapshot (per 100 g if its weight is known, else per portion). */
export function snapshotFromRecipe(r: Recipe, ings: RecipeIngredient[]): FoodSnapshot {
  const n = recipeNutrition(r, ings)
  return {
    foodId: null,
    recipeId: r.id,
    source: 'recipe',
    sourceId: r.id,
    name: r.name,
    brand: null,
    basisUnit: n.basis.basisUnit,
    nutrients: n.basis.nutrients,
    flags: n.basis.flags ?? {},
    density: null,
    servings: n.basis.servings ?? [],
    defaultServingId: n.basis.defaultServingId ?? null,
    packageQuantity: null,
    license: null,
    attribution: 'Recipe calculated from its ingredients',
    capturedFrom: r.updatedAt.toISOString(),
  }
}

// ------------------------------------------------------------- import --

/**
 * A recipe page turned into a draft: each ingredient line matched to a food from the catalogue with
 * an amount the food understands. Lines we cannot place stay in the list for the person to pick.
 * Nothing is saved here; the editor shows the draft and saves it like any recipe.
 */
export async function importRecipeFromUrl(db: Db, userId: string, url: string) {
  const page = await fetchPublicText(url)
  const draft = recipeFromHtml(page.text, page.url)
  if (!draft) throw new HttpError(422, 'no_recipe', 'No recipe found on that page')
  const ingredients = []
  for (const line of draft.ingredients) {
    const p = parseIngredientLine(line)
    const hit = p.food.length >= 2 ? (await searchFoods(db, userId, { q: p.food, page: 1, pageSize: 1, complete: false } as SearchInput)).items[0] : undefined
    let amount: number | null = null
    let unit = 'g'
    if (hit && p.amount !== null) {
      const basis = basisFromSnapshot(snapshotFromFood(hit))
      const fits = (u: string, a: number) => {
        try {
          nutrientsFor(basis, { amount: a, unit: u })
          return true
        } catch {
          return false
        }
      }
      // "3 eggs": a count means the food's own piece, if it has one that is not a generic portion
      const piece = hit.servings.find((s) => !/reference serving/i.test(s.label))
      if (p.unit && fits(p.unit, p.amount)) [amount, unit] = [p.amount, p.unit]
      else if (!p.unit && piece && fits(`serving:${piece.id}`, p.amount)) [amount, unit] = [p.amount, `serving:${piece.id}`]
    }
    ingredients.push({ line, food: hit ? foodDto(hit) : null, query: p.food, amount, unit })
  }
  return { name: draft.name, servings: draft.servings, url: draft.url, ingredients }
}
