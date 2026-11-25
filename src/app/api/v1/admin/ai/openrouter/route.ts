// "Connect OpenRouter": the admin signs in at OpenRouter, which hands back a one-time code; this
// trades it (with the page's PKCE verifier) for an API key and stores that key as the photo
// provider. The key goes from OpenRouter straight into the server's AI settings and never reaches
// the page. On the phone-only app "the server" is the phone itself, so the key stays there.
import { z } from 'zod'
import { loadAiConfig, saveAiConfig, testAiConfig, aiConfigSchema } from '@/modules/ai/settings'
import { withUser } from '@/server/api'
import { body, HttpError, json, route } from '@/server/http'

const OPENROUTER_BASE = 'https://openrouter.ai/api/v1'
const OPENROUTER_MODEL = 'openai/gpt-4o-mini'

const input = z.object({
  code: z.string().trim().min(8).max(400),
  verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/),
})

export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  if (user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the admin can change this')
  const { code, verifier } = await body(req, input)
  let key: string | undefined
  try {
    const res = await fetch(`${OPENROUTER_BASE}/auth/keys`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
      signal: AbortSignal.timeout(15_000),
    })
    if (res.status === 400 || res.status === 403) throw new HttpError(400, 'openrouter_code', 'OpenRouter did not accept this code. It works once and for 10 minutes.')
    if (!res.ok) throw new HttpError(502, 'provider_openrouter', `OpenRouter answered ${res.status}`)
    key = ((await res.json()) as { key?: unknown }).key as string | undefined
  } catch (e) {
    if (e instanceof HttpError) throw e
    throw new HttpError(502, 'provider_openrouter', 'OpenRouter could not be reached')
  }
  if (typeof key !== 'string' || !key) throw new HttpError(502, 'provider_openrouter', 'OpenRouter sent no key')
  const { cfg } = await loadAiConfig(db)
  // a model picked for OpenRouter before stays; anything else starts with a cheap one that sees photos
  const model = cfg.baseUrl === OPENROUTER_BASE && cfg.model ? cfg.model : OPENROUTER_MODEL
  const saved = await saveAiConfig(
    db,
    aiConfigSchema.parse({ provider: 'openai-compatible', ollamaBaseUrl: cfg.ollamaBaseUrl, ollamaModel: cfg.ollamaModel, baseUrl: OPENROUTER_BASE, model, apiKey: key, anthropicModel: cfg.anthropicModel, thirdParty: true }),
    user.id,
  )
  return json({ config: saved, test: await testAiConfig(db).catch(() => null) })
})
