// Historical insights from logged data only. Averages are taken over days that have at least
// one entry (and say so); a day whose energy total is a lower bound is marked incomplete.

import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { bodyWeights, diaryEntries, supplementIntakes } from '@/db/schema'
import { sumNutrients } from '@/lib/nutrients/calc'
import type { NutrientCode, NutrientMap } from '@/lib/nutrients/registry'
import { HttpError, notFound } from '@/server/http'
import type { User } from '@/server/session'
import { targetHistory, targetsOn } from '../account/service'

export const rangeSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine((r) => r.from <= r.to, 'from must be before to')
  .refine((r) => (Date.parse(r.to) - Date.parse(r.from)) / 86_400_000 <= 731, 'Range is limited to two years')

const TRACKED: NutrientCode[] = ['energy', 'protein', 'carbohydrate', 'fat', 'fibre', 'sugars', 'saturated_fat', 'sodium', 'potassium', 'calcium', 'magnesium', 'iron', 'zinc', 'vitamin_c', 'vitamin_d', 'vitamin_b12', 'caffeine']

function eachDate(from: string, to: string): string[] {
  const out: string[] = []
  for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10))
  return out
}

/** ISO week key, e.g. 2026-W41 (weeks start on Monday). */
export function isoWeek(date: string): string {
  const d = new Date(date + 'T00:00:00Z')
  const day = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - day + 3)
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

function pick(n: NutrientMap): NutrientMap {
  const out: NutrientMap = {}
  for (const c of TRACKED) if (n[c] !== undefined) out[c] = n[c]
  return out
}

export interface DayRow {
  date: string
  logged: boolean
  entries: number
  meals: number
  food: NutrientMap
  supplements: NutrientMap
  /** nutrients whose total is a lower bound because some entries lacked them */
  partial: NutrientCode[]
  incomplete: boolean
  estimatedShare: number
  targets: Record<string, number> | null
}

function averages(days: DayRow[], key: (d: DayRow) => string) {
  const groups = new Map<string, DayRow[]>()
  for (const d of days) {
    const k = key(d)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(d)
  }
  return [...groups.entries()].map(([period, list]) => {
    const logged = list.filter((d) => d.logged)
    const avg: NutrientMap = {}
    for (const c of TRACKED) {
      const vals = logged.map((d) => d.food[c]).filter((v): v is number => v !== undefined)
      if (vals.length) avg[c] = vals.reduce((a, b) => a + b, 0) / vals.length
    }
    return { period, days: list.length, loggedDays: logged.length, incompleteDays: logged.filter((d) => d.incomplete).length, average: avg }
  })
}

export async function history(db: Db, user: User, from: string, to: string) {
  const entries = await db
    .select({ date: diaryEntries.date, mealSlot: diaryEntries.mealSlot, nutrients: diaryEntries.nutrients, flags: diaryEntries.nutrientFlags, estimated: diaryEntries.estimated })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), gte(diaryEntries.date, from), lte(diaryEntries.date, to)))
  const intakes = await db
    .select()
    .from(supplementIntakes)
    .where(and(eq(supplementIntakes.userId, user.id), gte(supplementIntakes.date, from), lte(supplementIntakes.date, to)))
  const targets = await targetHistory(db, user.id)

  const days: DayRow[] = eachDate(from, to).map((date) => {
    const list = entries.filter((e) => e.date === date)
    const t = sumNutrients(list.map((e) => ({ nutrients: e.nutrients, flags: e.flags })))
    const supp = sumNutrients(intakes.filter((i) => i.date === date && i.countsTowardTotals).map((i) => ({ nutrients: i.nutrients })))
    const partial = (Object.keys(t.flags) as NutrientCode[]).filter((c) => t.flags[c] === 'partial' && TRACKED.includes(c))
    return {
      date,
      logged: list.length > 0,
      entries: list.length,
      meals: new Set(list.map((e) => e.mealSlot)).size,
      food: pick(t.totals),
      supplements: pick(supp.totals),
      partial,
      incomplete: list.length > 0 && (t.totals.energy === undefined || partial.includes('energy')),
      estimatedShare: list.length ? list.filter((e) => e.estimated).length / list.length : 0,
      targets: (targetsOn(targets, date) as Record<string, number> | null) ?? null,
    }
  })

  // supplement intake per ingredient per day (e.g. creatine 5 g), from the label snapshots
  const suppSeries = new Map<string, { unit: string; byDate: Record<string, number> }>()
  for (const i of intakes) {
    for (const ing of i.snapshot.ingredients) {
      if (ing.amount === null || !ing.unit || ing.amountBasis === 'nutrient' && ['energy', 'carbohydrate', 'fat', 'sugars', 'cholesterol'].includes(ing.nutrientCode ?? '')) continue
      const key = `${ing.name}|${ing.unit}`
      if (!suppSeries.has(key)) suppSeries.set(key, { unit: ing.unit, byDate: {} })
      const s = suppSeries.get(key)!
      s.byDate[i.date] = (s.byDate[i.date] ?? 0) + ing.amount * i.servings
    }
  }

  const logged = days.filter((d) => d.logged)
  let streak = 0
  for (let i = days.length - 1; i >= 0 && days[i].logged; i--) streak++
  const weights = await db
    .select({ date: bodyWeights.date, weightKg: bodyWeights.weightKg })
    .from(bodyWeights)
    .where(and(eq(bodyWeights.userId, user.id), gte(bodyWeights.date, from), lte(bodyWeights.date, to)))
    .orderBy(asc(bodyWeights.date))

  return {
    from,
    to,
    days,
    weeks: averages(days, (d) => isoWeek(d.date)),
    months: averages(days, (d) => d.date.slice(0, 7)),
    consistency: {
      days: days.length,
      loggedDays: logged.length,
      share: days.length ? logged.length / days.length : 0,
      averageMealsPerLoggedDay: logged.length ? logged.reduce((a, d) => a + d.meals, 0) / logged.length : 0,
      currentStreak: streak,
      incompleteDays: logged.filter((d) => d.incomplete).length,
    },
    supplements: [...suppSeries.entries()].map(([key, v]) => ({ name: key.split('|')[0], unit: v.unit, byDate: v.byDate })),
    bodyWeights: weights,
  }
}

// ---------------------------------------------------------------------- rings --

export interface RingDay {
  date: string
  logged: boolean
  /** food plus supplement intakes that count toward totals; absent = unknown */
  energy?: number
  protein?: number
  carbohydrate?: number
  partial: boolean
  targets: { energy?: number; protein?: number; carbohydrate?: number } | null
}

/** Per-day energy, protein and carbs against the targets of that day, for the calendar rings. */
export async function rings(db: Db, user: User, from: string, to: string): Promise<RingDay[]> {
  const entries = await db
    .select({ date: diaryEntries.date, nutrients: diaryEntries.nutrients, flags: diaryEntries.nutrientFlags })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), gte(diaryEntries.date, from), lte(diaryEntries.date, to)))
  const intakes = await db
    .select({ date: supplementIntakes.date, nutrients: supplementIntakes.nutrients })
    .from(supplementIntakes)
    .where(and(eq(supplementIntakes.userId, user.id), eq(supplementIntakes.countsTowardTotals, true), gte(supplementIntakes.date, from), lte(supplementIntakes.date, to)))
  const targets = await targetHistory(db, user.id)
  const byDate = new Map<string, { nutrients: NutrientMap; flags?: Record<string, string> }[]>()
  for (const e of entries) {
    if (!byDate.has(e.date)) byDate.set(e.date, [])
    byDate.get(e.date)!.push({ nutrients: e.nutrients, flags: e.flags as Record<string, string> })
  }
  const suppByDate = new Map<string, { nutrients: NutrientMap }[]>()
  for (const i of intakes) {
    if (!suppByDate.has(i.date)) suppByDate.set(i.date, [])
    suppByDate.get(i.date)!.push({ nutrients: i.nutrients })
  }
  return eachDate(from, to).map((date) => {
    const food = byDate.get(date) ?? []
    const supp = suppByDate.get(date) ?? []
    const tg = targetsOn(targets, date)
    const target = tg ? { energy: tg.energy, protein: tg.protein, carbohydrate: tg.carbohydrate } : null
    if (!food.length && !supp.length) return { date, logged: false, partial: false, targets: target }
    // supplements add what their labels state; a label that does not mention a nutrient
    // says nothing about it, so it never turns a food total into a lower bound
    const sum = sumNutrients(food as Parameters<typeof sumNutrients>[0])
    const pick3 = (c: 'energy' | 'protein' | 'carbohydrate') => {
      const extra = supp.map((x) => x.nutrients[c]).filter((v): v is number => v !== undefined)
      const base = food.length ? sum.totals[c] : undefined
      if (base === undefined && !extra.length) return undefined
      return (base ?? 0) + extra.reduce((a, v) => a + v, 0)
    }
    return {
      date,
      logged: food.length > 0,
      energy: pick3('energy'),
      protein: pick3('protein'),
      carbohydrate: pick3('carbohydrate'),
      partial: (['energy', 'protein', 'carbohydrate'] as const).some((c) => sum.flags[c] === 'partial'),
      targets: target,
    }
  })
}

// ---------------------------------------------------------------- body weight --

export const weightSchema = z.object({ date: z.iso.date(), weightKg: z.number().min(20).max(400), note: z.string().max(200).nullish() })

export async function upsertWeight(db: Db, userId: string, input: z.infer<typeof weightSchema>) {
  const [row] = await db
    .insert(bodyWeights)
    .values({ userId, date: input.date, weightKg: input.weightKg, note: input.note ?? null })
    .onConflictDoUpdate({ target: [bodyWeights.userId, bodyWeights.date], set: { weightKg: input.weightKg, note: input.note ?? null } })
    .returning()
  return row
}

export async function listWeights(db: Db, userId: string, from: string, to: string) {
  return db
    .select({ id: bodyWeights.id, date: bodyWeights.date, weightKg: bodyWeights.weightKg, note: bodyWeights.note })
    .from(bodyWeights)
    .where(and(eq(bodyWeights.userId, userId), gte(bodyWeights.date, from), lte(bodyWeights.date, to)))
    .orderBy(asc(bodyWeights.date))
}

export async function deleteWeight(db: Db, userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound('weight')
  const r = await db.delete(bodyWeights).where(and(eq(bodyWeights.id, id), eq(bodyWeights.userId, userId))).returning({ id: bodyWeights.id })
  if (!r.length) throw notFound('weight')
}

export function parseRange(params: URLSearchParams) {
  const r = rangeSchema.safeParse({ from: params.get('from'), to: params.get('to') })
  if (!r.success) throw new HttpError(400, 'invalid_range', r.error.issues[0]?.message ?? 'Invalid range')
  return r.data
}
