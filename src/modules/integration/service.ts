// The integration boundary for other apps (first candidate: openGym). Access is by personal
// access token with explicit scopes, created by the user in Settings. Tokens are shown once
// and stored hashed. See docs/integration-opengym.md for the contract.

import { and, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { apiTokens } from '@/db/schema'
import { notFound } from '@/server/http'
import { newToken, sha256, type User } from '@/server/session'
import { history } from '../analytics/service'

export const SCOPES = {
  'summary:read': 'Daily nutrition totals and body weight (no individual foods, no photos)',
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
