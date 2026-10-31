// The integration boundary for other apps (first candidate: openGym). Access is by personal
// access token with explicit scopes, created by the user in Settings. Tokens are shown once
// and stored hashed. See docs/integration-opengym.md for the contract.

import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { apiTokens, checkIns, dayNotes, diaryEntries } from '@/db/schema'
import { notFound } from '@/server/http'
import { newToken, sha256, type User } from '@/server/session'
import { history, listMeasurements } from '../analytics/service'
import { training } from './opengym'
import { liftTrends } from '@/lib/training'

export const SCOPES = {
  'summary:read': 'Daily nutrition totals and body weight (no individual foods, no photos)',
  'coach:read': 'A coach\'s read-only view: daily totals, the foods eaten, day notes, body weight, measurements, check-ins and openGym sessions with lift trends (no photos, nothing can be changed)',
} as const
export type Scope = keyof typeof SCOPES

export const tokenSchema = z.object({
  name: z.string().trim().min(1).max(60),
  scopes: z.array(z.enum(Object.keys(SCOPES) as [Scope, ...Scope[]])).min(1),
})

export async function createToken(db: Db, userId: string, input: z.infer<typeof tokenSchema>) {
  const token = `on_${newToken()}`
  const [row] = await db
    .insert(apiTokens)
    .values({ userId, name: input.name, tokenHash: sha256(token), hint: token.slice(-4), scopes: input.scopes })
    .returning()
  const { tokenHash: _h, ...rest } = row
  return { token, record: rest }
}

export async function listTokens(db: Db, userId: string) {
  const rows = await db.select().from(apiTokens).where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt))).orderBy(desc(apiTokens.createdAt))
  return rows.map(({ tokenHash: _h, ...r }) => r)
}

export async function revokeToken(db: Db, userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) throw notFound('token')
  const r = await db
    .update(apiTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .returning({ id: apiTokens.id })
  if (!r.length) throw notFound('token')
}

/** Contract v1 of the shareable summary. Additive changes only; breaking changes get /api/v2. */
export async function summaryV1(db: Db, user: User, from: string, to: string) {
  const h = await history(db, user, from, to)
  return {
    schema: 'opennutrition.summary.v1',
    subject: { id: user.id },
    range: { from, to },
    units: { energy: 'kcal', mass: 'g', weight: 'kg' },
    days: h.days
      .filter((d) => d.logged)
      .map((d) => ({
        date: d.date,
        energy: d.food.energy ?? null,
        protein: d.food.protein ?? null,
        carbohydrate: d.food.carbohydrate ?? null,
        fat: d.food.fat ?? null,
        complete: !d.incomplete,
        estimatedShare: d.estimatedShare,
        targets: d.targets ? { energy: d.targets.energy ?? null, protein: d.targets.protein ?? null } : null,
      })),
    bodyWeights: h.bodyWeights,
  }
}

/**
 * What a coach sees through a share link (scope coach:read): the person's first name, each day's
 * totals against that day's targets, the foods (name, meal, energy, protein), weigh-ins and the
 * last check-ins. Read-only by construction: the token cannot reach any write route.
 */
export async function coachView(db: Db, user: User, from: string, to: string) {
  const h = await history(db, user, from, to)
  const entries = await db
    .select({ date: diaryEntries.date, meal: diaryEntries.mealSlot, name: diaryEntries.name, nutrients: diaryEntries.nutrients })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), gte(diaryEntries.date, from), lte(diaryEntries.date, to)))
    .orderBy(diaryEntries.date, diaryEntries.position)
  const meals = new Map(user.settings.mealSlots.map((m) => [m.id, m.name]))
  const notes = new Map((await db.select().from(dayNotes).where(and(eq(dayNotes.userId, user.id), gte(dayNotes.date, from), lte(dayNotes.date, to)))).map((n) => [n.date, n.text]))
  const recentCheckIns = await db.select().from(checkIns).where(eq(checkIns.userId, user.id)).orderBy(desc(checkIns.date)).limit(8)
  // openGym, when linked: what was trained each day and whether the lifts hold up (no exercise details)
  const og = await training(db, user.id, new Date(Date.parse(to + 'T12:00:00Z') - 34 * 86_400_000).toISOString().slice(0, 10), to)
  return {
    schema: 'opennutrition.coach.v1',
    name: user.displayName.split(' ')[0],
    range: { from, to },
    days: h.days.map((d) => ({
      date: d.date,
      logged: d.logged,
      note: notes.get(d.date) ?? null,
      energy: d.food.energy ?? null,
      protein: d.food.protein ?? null,
      carbohydrate: d.food.carbohydrate ?? null,
      fat: d.food.fat ?? null,
      targets: d.targets ? { energy: d.targets.energy ?? null, protein: d.targets.protein ?? null } : null,
      foods: entries
        .filter((e) => e.date === d.date)
        .map((e) => ({ meal: meals.get(e.meal) ?? (e.meal === 'drinks' ? 'Drinks' : e.meal), name: e.name, energy: e.nutrients.energy ?? null, protein: e.nutrients.protein ?? null })),
      training: og.workouts.filter((w) => w.d === d.date && w.d >= from).map((w) => ({ name: w.name, minutes: w.minutes, sets: w.sets, volumeKg: w.volumeKg ?? null })),
    })),
    lifts: og.linked ? liftTrends(og.workouts, to).map(({ key, name, before, now, pct }) => ({ key, name, before, now, pct })) : [],
    weights: h.bodyWeights.map((w) => ({ date: w.date, kg: w.weightKg })),
    measurements: (await listMeasurements(db, user.id, from, to)).map(({ id: _i, ...m }) => m),
    checkIns: recentCheckIns.map((c) => ({ date: c.date, tdee: c.tdee, status: c.status, energy: c.applied?.energy ?? null })),
  }
}
