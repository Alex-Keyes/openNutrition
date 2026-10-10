// The AI provider as the admin set it in the app (app_config 'ai'), falling back to the
// environment. The API key never leaves the server: reads say only whether one is set.
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { Db } from '@/db'
import { appConfig } from '@/db/schema'
import { envAiConfig, visionProvider, type AiConfig } from './providers'

// only the stored row is cached; the environment is read fresh, so a config change applies at once
let cache: { at: number; db: Db; saved: Partial<AiConfig> | undefined } | null = null

export async function loadAiConfig(db: Db): Promise<{ cfg: AiConfig; fromApp: boolean }> {
  if (!cache || cache.db !== db || Date.now() - cache.at > 30_000) {
    const [row] = await db.select().from(appConfig).where(eq(appConfig.key, 'ai'))
    cache = { at: Date.now(), db, saved: row?.value as Partial<AiConfig> | undefined }
  }
  const env = envAiConfig()
  const saved = cache.saved
  return saved?.provider ? { cfg: { ...env, ...saved } as AiConfig, fromApp: true } : { cfg: env, fromApp: false }
}

export const aiConfigSchema = z.object({
  provider: z.enum(['none', 'ollama', 'openai-compatible']),
  ollamaBaseUrl: z.string().trim().max(300).default(''),
  ollamaModel: z.string().trim().max(120).default(''),
  baseUrl: z.string().trim().max(300).default(''),
  /** empty keeps the stored key; send `clearKey` to remove it */
  apiKey: z.string().trim().max(400).default(''),
  clearKey: z.boolean().default(false),
  model: z.string().trim().max(120).default(''),
  thirdParty: z.boolean().default(true),
})

export async function saveAiConfig(db: Db, input: z.infer<typeof aiConfigSchema>) {
  const { cfg } = await loadAiConfig(db)
  const { clearKey, ...rest } = input
  // a stored key is only kept for the same address: it never goes to a host it was not made for
  const keep = !clearKey && (rest.baseUrl || cfg.baseUrl) === cfg.baseUrl
  const value: AiConfig = { ...cfg, ...rest, apiKey: rest.apiKey || (keep ? cfg.apiKey : '') }
  await db.insert(appConfig).values({ key: 'ai', value }).onConflictDoUpdate({ target: appConfig.key, set: { value, updatedAt: new Date() } })
  cache = null
  return publicAiConfig(db)
}

/** Back to the server's environment settings. */
export async function resetAiConfig(db: Db) {
  await db.delete(appConfig).where(eq(appConfig.key, 'ai'))
  cache = null
  return publicAiConfig(db)
}

export async function publicAiConfig(db: Db) {
  const { cfg, fromApp } = await loadAiConfig(db)
  const { apiKey, ...rest } = cfg
  return { ...rest, hasKey: !!apiKey, keyHint: apiKey ? '…' + apiKey.slice(-4) : null, fromApp }
}

/** Can the configured provider be reached with the configured model? */
export async function testAiConfig(db: Db): Promise<{ ok: boolean; message?: string }> {
  const { cfg } = await loadAiConfig(db)
  const p = visionProvider(cfg)
  if (!p) return { ok: false, message: 'No provider chosen' }
  const ok = await p.ping(AbortSignal.timeout(6000))
  return ok ? { ok } : { ok, message: cfg.provider === 'ollama' ? `Ollama did not answer at ${cfg.ollamaBaseUrl}, or the model ${cfg.ollamaModel} is not pulled` : 'The provider did not accept the address or key' }
}
