// The "Claude (subscription)" provider end to end through the API, with a stand-in for the
// Agent SDK: nothing here starts the real runtime or talks to Anthropic.
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { call, freshDb, signUp } from '../helpers'
import { POST as analyze } from '@/app/api/v1/ai/analyze/route'
import { POST as label } from '@/app/api/v1/ai/label/route'
import { GET as status } from '@/app/api/v1/ai/status/route'
import { DELETE as resetCfg, GET as getCfg, PUT as putCfg } from '@/app/api/v1/admin/ai/route'
import { DELETE as disconnect, PUT as connect } from '@/app/api/v1/admin/ai/claude/route'
import { POST as testCfg } from '@/app/api/v1/admin/ai/test/route'
import { PATCH as patchMe } from '@/app/api/v1/me/route'
import { aiAnalyses } from '@/db/schema'
import { setClaudeSdkForTests, type ClaudeSdk } from '@/modules/ai/claude'
import { resetConfig } from '@/server/config'
import { resetRateLimits } from '@/server/ratelimit'

const TOKEN = 'sk-ant-oat01-' + 'Z'.repeat(48) + '-integration'
const meal = { isFood: true, foods: [{ name: 'banana', label: 'banana', searchTerms: [], estimatedGrams: 110, portionDescription: null, confidence: 'high', notes: null }], uncertainties: [] }
const nutritionLabel = { isLabel: true, productName: 'Bar', brand: null, per: '100g', energyKcal: 400, fat: 10, carbohydrate: 50, protein: 20 }

let h: Awaited<ReturnType<typeof freshDb>>
let admin: Awaited<ReturnType<typeof signUp>>
let bob: Awaited<ReturnType<typeof signUp>>
let jpeg: Buffer
let dataDir: string
const calls: { options: Record<string, unknown>; text: string; images: number }[] = []
/** what the stand-in answers next */
let reply: () => Record<string, unknown>[] = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(meal) }]

const fake: ClaudeSdk = {
  query({ prompt, options }) {
    return (async function* () {
      const rec = { options, text: '', images: 0 }
      for await (const m of prompt) {
        for (const b of (m as { message: { content: { type: string; text?: string }[] } }).message.content) {
          if (b.type === 'image') rec.images++
          if (b.text) rec.text += b.text
        }
      }
      calls.push(rec)
      yield* reply()
    })()
  },
}

function form(buf: Buffer) {
  const f = new FormData()
  f.append('photo', new File([new Uint8Array(buf)], 'meal.jpg', { type: 'image/jpeg' }))
  return f
}
/** every response body the admin or a user gets must be free of the token */
const clean = (r: { json: unknown }) => expect(JSON.stringify(r.json)).not.toContain('sk-ant')

beforeAll(async () => {
  dataDir = mkdtempSync(path.join(tmpdir(), 'on-claude-int-'))
  process.env.DATA_DIR = dataDir
  process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), 'on-up-'))
  process.env.AI_PROVIDER = 'none'
  resetConfig()
  setClaudeSdkForTests(fake)
  h = await freshDb()
  admin = await signUp('owner') // the first account is the admin
  bob = await signUp('bob')
  jpeg = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#c8b478' } }).jpeg().toBuffer()
})
afterAll(async () => {
  setClaudeSdkForTests(undefined)
  rmSync(dataDir, { recursive: true, force: true })
  for (const k of ['DATA_DIR', 'UPLOAD_DIR', 'AI_PROVIDER']) delete process.env[k]
  resetConfig()
  await h.close()
})
beforeEach(() => resetRateLimits())

describe('Claude (subscription) set up by the admin', () => {
  it('connects a write-only token, picks the model and tests without user data', async () => {
    expect((await call(connect, 'PUT', '/x', { cookie: bob.cookie, body: { token: TOKEN } })).status).toBe(403)
    const bad = await call(connect, 'PUT', '/x', { cookie: admin.cookie, body: { token: 'sk-ant-api03-' + 'k'.repeat(40) } })
    expect(bad.status).toBe(400)
    expect(bad.json.error.message).toMatch(/API key/)
    clean(bad)

    const c = await call(connect, 'PUT', '/x', { cookie: admin.cookie, body: { token: TOKEN, label: "Duarte's Max plan" } })
    expect(c.status).toBe(200)
    expect(c.json.claude).toMatchObject({ connected: true, label: "Duarte's Max plan", bound: false, installed: true })
    expect(c.json.claude.addedAt).toMatch(/^\d{4}-/)
    clean(c)

    const saved = await call(putCfg, 'PUT', '/x', { cookie: admin.cookie, body: { provider: 'claude', claudeModel: 'opus', thirdParty: false } })
    expect(saved.status).toBe(200)
    // photos to Anthropic are third party, whatever the form claimed
    expect(saved.json).toMatchObject({ provider: 'claude', claudeModel: 'opus', thirdParty: true, fromApp: true })
    clean(saved)
    clean(await call(getCfg, 'GET', '/x', { cookie: admin.cookie }))

    const t = await call(testCfg, 'POST', '/x', { cookie: admin.cookie })
    expect(t.json).toEqual({ ok: true })
    const last = calls.at(-1)!
    expect(last.images).toBe(0)
    expect(last.options.model).toBe('opus')
    expect(last.options.tools).toEqual([])

    const st = await call(status, 'GET', '/x', { cookie: bob.cookie })
    expect(st.json).toMatchObject({ enabled: true, available: true, provider: 'claude', model: 'opus', thirdParty: true, consentRequired: true })
    clean(st)
  })

  it('a failing test says why, and still never echoes the token', async () => {
    reply = () => [{ type: 'result', subtype: 'success', is_error: true, result: `Invalid bearer token ${TOKEN} (401)` }]
    const t = await call(testCfg, 'POST', '/x', { cookie: admin.cookie })
    expect(t.json.ok).toBe(false)
    expect(t.json.message).toMatch(/token/)
    clean(t)
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(meal) }]
  })
})

describe('using it', () => {
  it('needs consent first, like every third-party provider', async () => {
    const r = await call(analyze, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(r.status).toBe(412)
    expect(r.json.error.code).toBe('consent_required')
    const l = await call(label, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(l.status).toBe(412)
  })

  it('analyses a meal photo for the first account and binds the subscription to it', async () => {
    await call(patchMe, 'PATCH', '/x', { cookie: admin.cookie, body: { settings: { aiPhotoConsent: true } } })
    const before = calls.length
    const r = await call(analyze, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(r.status).toBe(201)
    expect(r.json.analysis).toMatchObject({ provider: 'claude', model: 'opus', status: 'done' })
    expect(r.json.analysis.result.candidates[0].name).toBe('banana')
    expect(calls.length).toBe(before + 1)
    expect(calls.at(-1)!.images).toBe(1)
    clean(r)
    const cfg = await call(getCfg, 'GET', '/x', { cookie: admin.cookie })
    expect(cfg.json.claude.bound).toBe(true)
  })

  it('reads a nutrition label for the same account', async () => {
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(nutritionLabel) }]
    const l = await call(label, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(l.status).toBe(200)
    expect(l.json.label.nutrients).toMatchObject({ energy: 400, protein: 20 })
    expect(calls.at(-1)!.text).toMatch(/nutrition facts table/)
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(meal) }]
  })

  it('a malformed answer is rejected, not repaired', async () => {
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: '{"foods":[{"name":"pizza","calories":800}]}' }]
    const r = await call(analyze, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(r.status).toBe(502)
    expect(r.json.error.code).toBe('ai_bad_response')
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(meal) }]
  })

  it('a usage limit is a clear, temporary failure, stored without the token', async () => {
    reply = () => [{ type: 'result', subtype: 'success', is_error: true, result: `usage limit reached for ${TOKEN}` }]
    const r = await call(analyze, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })
    expect(r.status).toBe(503)
    expect(r.json.error.message).toMatch(/usage limit/)
    clean(r)
    const [row] = await h.db.select().from(aiAnalyses).where(eq(aiAnalyses.id, r.json.error.details.analysisId))
    expect(row.error).not.toContain('sk-ant')
    reply = () => [{ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify(meal) }]
  })

  it('refuses every other account: a personal plan is for one person', async () => {
    await call(patchMe, 'PATCH', '/x', { cookie: bob.cookie, body: { settings: { aiPhotoConsent: true } } })
    const before = calls.length
    const r = await call(analyze, 'POST', '/x', { cookie: bob.cookie, body: form(jpeg) })
    expect(r.status).toBe(403)
    expect(r.json.error.code).toBe('personal_subscription')
    expect(r.json.error.message).toMatch(/one person's own Claude subscription/)
    const l = await call(label, 'POST', '/x', { cookie: bob.cookie, body: form(jpeg) })
    expect(l.status).toBe(403)
    expect(calls.length).toBe(before) // the runtime never started for bob
    const st = await call(status, 'GET', '/x', { cookie: bob.cookie })
    expect(st.json).toMatchObject({ enabled: false, personal: true })
    // and nothing was recorded against bob
    expect(await h.db.select().from(aiAnalyses).where(eq(aiAnalyses.userId, bob.id))).toHaveLength(0)
  })

  it('disconnect deletes the token and the binding; a new token starts fresh', async () => {
    const d = await call(disconnect, 'DELETE', '/x', { cookie: admin.cookie })
    expect(d.json.claude).toMatchObject({ connected: false, bound: false })
    expect(existsSync(path.join(dataDir, 'claude-token.json'))).toBe(false)
    const r = await call(analyze, 'POST', '/x', { cookie: bob.cookie, body: form(jpeg) })
    expect(r.status).toBe(503)
    expect(r.json.error.message).toMatch(/No Claude token/)
    await call(connect, 'PUT', '/x', { cookie: admin.cookie, body: { token: TOKEN } })
    expect((await call(analyze, 'POST', '/x', { cookie: bob.cookie, body: form(jpeg) })).status).toBe(201)
    expect((await call(analyze, 'POST', '/x', { cookie: admin.cookie, body: form(jpeg) })).status).toBe(403)
    await call(disconnect, 'DELETE', '/x', { cookie: admin.cookie })
    await call(resetCfg, 'DELETE', '/x', { cookie: admin.cookie })
  })
})
