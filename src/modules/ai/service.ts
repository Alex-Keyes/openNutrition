// Meal-photo analysis workflow:
//   photo -> provider -> strict schema -> catalogue matches -> editable confirmation -> diary.
// Nothing reaches the diary without the user confirming. Quantities are estimates and every
// entry created from a photo is flagged as estimated. Nutrients come from the catalogue.

import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { and, eq, isNotNull, lt } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { aiAnalyses } from '@/db/schema'
import { config } from '@/server/config'
import { HttpError, notFound } from '@/server/http'
import type { User } from '@/server/session'
import { addEntry, entryDto } from '../diary/service'
import { foodDto, searchFoods, type Food } from '../foods/service'
import { processMealPhoto } from './image'
import { claimClaude, claudeUsableBy, PERSONAL_REFUSAL } from './claude'
import { AiProviderError, visionProvider, type VisionProvider } from './providers'
import { loadAiConfig } from './settings'
import { parseAnalysis, type AiCandidate } from './schema'

export type Analysis = typeof aiAnalyses.$inferSelect

export interface CandidateWithMatches extends AiCandidate {
  matches: ReturnType<typeof matchDto>[]
}

function matchDto(f: ReturnType<typeof foodDto>) {
  return {
    id: f.id,
    name: f.name,
    brand: f.brand,
    source: f.source,
    basisUnit: f.basisUnit,
    nutrients: f.nutrients,
    servings: f.servings,
    defaultServingId: f.defaultServingId,
    completeness: f.completeness,
  }
}

function photoDir(userId: string) {
  return path.join(config().UPLOAD_DIR, 'meal-photos', userId)
}

let pingCache: { at: number; ok: boolean; key: string } | null = null

/**
 * May this user send a photo to this provider? Third party: only after they agreed. A personal
 * subscription: only its owner, and the first account to use it becomes the owner.
 */
export async function assertMayUse(provider: VisionProvider, user: User, consentMessage: string) {
  if (provider.thirdParty && !user.settings.aiPhotoConsent) throw new HttpError(412, 'consent_required', consentMessage)
  if (provider.personal && !(await claimClaude(user.id))) throw new HttpError(403, 'personal_subscription', PERSONAL_REFUSAL)
}

export async function aiStatus(db: Db, user: User) {
  const p = visionProvider((await loadAiConfig(db)).cfg)
  if (!p) return { enabled: false, available: false, provider: 'none', model: null, thirdParty: false, consentRequired: false, canConfigure: user.role === 'admin' }
  // somebody else's subscription: for this account it is as good as not set up
  if (p.personal && !(await claudeUsableBy(user.id)))
    return { enabled: false, available: false, provider: p.id, model: null, thirdParty: true, consentRequired: false, personal: true, canConfigure: user.role === 'admin' }
  const key = p.id + p.model
  if (!pingCache || pingCache.key !== key || Date.now() - pingCache.at > 30_000) pingCache = { at: Date.now(), ok: await p.ping(AbortSignal.timeout(2500)), key }
  return {
    enabled: true,
    available: pingCache.ok,
    provider: p.id,
    model: p.model,
    thirdParty: p.thirdParty,
    consentRequired: p.thirdParty && !user.settings.aiPhotoConsent,
    canConfigure: user.role === 'admin',
    photoRetentionDays: user.settings.photoRetentionDays,
  }
}

const FILLER = new Set(['and', 'with', 'the', 'raw', 'fresh', 'cooked', 'food', 'dish', 'small', 'large', 'piece', 'slice', 'plain', 'mixed'])
/** Word stems of a food name, so "carrots" still finds "Carrots, raw" and "Karotten" stays apart. */
function stems(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3 && !FILLER.has(w))
    .map((w) => w.slice(0, Math.max(4, w.length - 2)))
}

/**
 * Find catalogue candidates for one AI guess: the name first, then its search terms. A result
 * must share a real word with what the model saw; the fuzzy search alone would otherwise offer
 * tomato purée for "pizza" when the catalogue has no pizza.
 */
async function matchCandidate(db: Db, userId: string, c: AiCandidate): Promise<Food[]> {
  const want = new Set([c.name, ...c.searchTerms].flatMap(stems))
  const related = (f: Food) => {
    const words = (f.name + ' ' + (f.brand ?? '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/)
    return [...want].some((st) => words.some((w) => w.startsWith(st)))
  }
  const seen = new Map<string, Food>()
  for (const q of [c.name, ...c.searchTerms].slice(0, 4)) {
    const r = await searchFoods(db, userId, { q, page: 1, pageSize: 6, sort: 'relevance', complete: false, mine: false, source: undefined, hasBarcode: undefined })
    for (const f of r.items) if (!seen.has(f.id) && related(f)) seen.set(f.id, f)
    if (seen.size >= 5) break
  }
  return [...seen.values()].slice(0, 5)
}

export async function purgeExpiredPhotos(db: Db) {
  const expired = await db
    .select({ id: aiAnalyses.id, imagePath: aiAnalyses.imagePath })
    .from(aiAnalyses)
    .where(and(isNotNull(aiAnalyses.imagePath), lt(aiAnalyses.imageExpiresAt, new Date())))
  for (const e of expired) {
    if (e.imagePath) await rm(e.imagePath, { force: true })
    await db.update(aiAnalyses).set({ imagePath: null, imageExpiresAt: null }).where(eq(aiAnalyses.id, e.id))
  }
  return expired.length
}

/** Local models on a small CPU are slow; give them at least this long. */
const LOCAL_MIN_TIMEOUT_MS = 600_000

/** Analyses still waiting for the provider, so discarding one also stops the model. */
const running = new Map<string, AbortController>()

export function timeoutFor(providerId: string) {
  return providerId === 'ollama' ? Math.max(config().AI_TIMEOUT_MS, LOCAL_MIN_TIMEOUT_MS) : config().AI_TIMEOUT_MS
}

/** Models (small local ones especially) sometimes repeat an item; keep the first of each. */
function dedupe(foods: AiCandidate[]): AiCandidate[] {
  const seen = new Set<string>()
  return foods.filter((f) => {
    const k = f.name.toLowerCase().replace(/\s+/g, ' ').trim()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/**
 * Start an analysis. It runs as a job: when the provider answers within a few seconds the
 * finished analysis comes back directly; a slow (local) model answers later and the client
 * polls `GET /api/v1/ai/analyses/{id}`, which shows status "pending" until then.
 */
export async function analyzeMealPhoto(db: Db, user: User, file: Buffer, opts: { wait?: number; onLate?: (a: Analysis) => void } = {}) {
  const provider = visionProvider((await loadAiConfig(db)).cfg)
  if (!provider) throw new HttpError(503, 'ai_disabled', 'Photo analysis is not set up on this server. Add the foods manually.')
  await assertMayUse(provider, user, 'This server sends photos to an external AI provider. Confirm in Settings before using photo analysis.')
  await purgeExpiredPhotos(db).catch(() => {})

  const jpeg = await processMealPhoto(file, config().MAX_UPLOAD_MB * 1048576)
  const id = crypto.randomUUID()
  const cancel = new AbortController()
  const signal = AbortSignal.any([cancel.signal, AbortSignal.timeout(timeoutFor(provider.id))])
  const retention = user.settings.photoRetentionDays
  let imagePath: string | null = null
  if (retention > 0) {
    await mkdir(photoDir(user.id), { recursive: true })
    imagePath = path.join(photoDir(user.id), `${id}.jpg`)
    await writeFile(imagePath, jpeg, { mode: 0o600 })
  }
  const [pending] = await db
    .insert(aiAnalyses)
    .values({ id, userId: user.id, provider: provider.id, model: provider.model, status: 'pending', imagePath, imageExpiresAt: imagePath ? new Date(Date.now() + retention * 86_400_000) : null })
    .returning()

  running.set(id, cancel)
  const job = (async () => {
    let parsed
    try {
      parsed = parseAnalysis(await provider.analyze(jpeg.toString('base64'), signal, user.locale))
    } catch (e) {
      const message = e instanceof AiProviderError ? e.message : (e as Error).message
      const [row] = await db.update(aiAnalyses).set({ status: 'failed', error: message.slice(0, 500) }).where(and(eq(aiAnalyses.id, id), eq(aiAnalyses.status, 'pending'))).returning()
      const status = e instanceof AiProviderError ? (e.kind === 'timeout' ? 504 : e.kind === 'unavailable' ? 503 : 502) : 502
      return { row, error: new HttpError(status, e instanceof AiProviderError ? `ai_${e.kind}` : 'ai_bad_response', message + '. You can still add the foods manually.', { analysisId: id }) }
    }
    const candidates: CandidateWithMatches[] = []
    try {
      for (const c of dedupe(parsed.foods)) candidates.push({ ...c, matches: (await matchCandidate(db, user.id, c)).map((f) => matchDto(foodDto(f))) })
    } catch (e) {
      // the catalogue failed us, not the model: still a finished, failed analysis, not a stuck one
      const [row] = await db.update(aiAnalyses).set({ status: 'failed', error: 'Could not look up the foods' }).where(and(eq(aiAnalyses.id, id), eq(aiAnalyses.status, 'pending'))).returning()
      console.error('photo matching:', (e as Error).message)
      return { row, error: new HttpError(500, 'internal', 'Something went wrong', { analysisId: id }) }
    }
    const result = { isFood: parsed.isFood, uncertainties: parsed.uncertainties, candidates }
    // a user who discarded it while it was running keeps it discarded
    const [row] = await db.update(aiAnalyses).set({ status: 'done', result }).where(and(eq(aiAnalyses.id, id), eq(aiAnalyses.status, 'pending'))).returning()
    return { row: row ?? pending, error: null }
  })().finally(() => running.delete(id))

  let timer: ReturnType<typeof setTimeout> | undefined
  const settled = await Promise.race([job, new Promise<null>((r) => (timer = setTimeout(() => r(null), opts.wait ?? config().AI_INLINE_WAIT_MS)))])
  clearTimeout(timer)
  if (!settled) {
    // no "done" or "failed" push for an analysis the user cancelled
    job.then((j) => j.row && !cancel.signal.aborted && opts.onLate?.(j.row)).catch(() => {})
    return { analysis: analysisDto(pending), done: false }
  }
  if (settled.error) throw settled.error
  return { analysis: analysisDto(settled.row), done: true }
}

export function analysisDto(a: Analysis) {
  const { userId: _u, imagePath, ...rest } = a
  return { ...rest, hasPhoto: !!imagePath }
}

export async function getAnalysis(db: Db, userId: string, id: string): Promise<Analysis> {
  if (!z.uuid().safeParse(id).success) throw notFound('analysis')
  const [a] = await db.select().from(aiAnalyses).where(and(eq(aiAnalyses.id, id), eq(aiAnalyses.userId, userId))).limit(1)
  if (!a) throw notFound('analysis')
  if (a.status === 'pending' && Date.now() - a.createdAt.getTime() > timeoutFor(a.provider) + 60_000) {
    const [row] = await db.update(aiAnalyses).set({ status: 'failed', error: 'The analysis was interrupted. Try the photo again.' }).where(and(eq(aiAnalyses.id, a.id), eq(aiAnalyses.status, 'pending'))).returning()
    return row ?? (await db.select().from(aiAnalyses).where(eq(aiAnalyses.id, a.id)))[0]
  }
  return a
}

export const confirmSchema = z.object({
  date: z.iso.date(),
  mealSlot: z.string().min(1).max(32),
  items: z
    .array(
      z.union([
        z.object({ foodId: z.uuid(), amount: z.number().positive().max(10000), unit: z.string().min(1).max(40) }),
        // a food the catalogue does not have: the user types the nutrients
        z.object({ custom: z.object({ name: z.string().trim().min(1).max(200), nutrients: z.record(z.string(), z.number().min(0).max(100000)) }) }),
      ]),
    )
    .min(1)
    .max(20),
})

/** The user-reviewed result becomes diary entries, flagged as estimated. */
export async function confirmAnalysis(db: Db, user: User, id: string, input: z.infer<typeof confirmSchema>) {
  const a = await getAnalysis(db, user.id, id)
  if (a.status !== 'done') throw new HttpError(409, 'not_confirmable', a.status === 'confirmed' ? 'This analysis was already saved' : 'This analysis cannot be saved')
  const entries = []
  for (const item of input.items) {
    const e =
      'foodId' in item
        ? await addEntry(db, user, { date: input.date, mealSlot: input.mealSlot, foodId: item.foodId, amount: item.amount, unit: item.unit, sourceKind: 'ai_photo', estimated: true, aiAnalysisId: a.id })
        : await addEntry(db, user, { date: input.date, mealSlot: input.mealSlot, custom: item.custom, amount: 1, unit: 'serving', sourceKind: 'ai_photo', estimated: true, aiAnalysisId: a.id })
    entries.push(entryDto(e))
  }
  await db.update(aiAnalyses).set({ status: 'confirmed', confirmedAt: new Date() }).where(eq(aiAnalyses.id, a.id))
  return entries
}

export async function discardAnalysis(db: Db, userId: string, id: string) {
  const a = await getAnalysis(db, userId, id)
  running.get(a.id)?.abort()
  if (a.imagePath) await rm(a.imagePath, { force: true })
  await db.update(aiAnalyses).set({ status: a.status === 'confirmed' ? 'confirmed' : 'discarded', imagePath: null, imageExpiresAt: null }).where(eq(aiAnalyses.id, a.id))
}
