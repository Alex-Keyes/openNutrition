// Vision providers. openNutrition works without any of them; AI_PROVIDER=none disables the
// photo workflow and the app falls back to manual entry.
//
//  - ollama:            local/self-hosted Ollama with a vision model (default, free)
//  - openai-compatible: any /chat/completions endpoint that accepts image_url parts
//                       (vLLM, LM Studio, llama.cpp server, or a hosted API you choose)
//  - claude:            the owner's own Claude Pro/Max subscription through the Claude Agent SDK
//                       (see claude.ts; personal, bound to one account)
//  - mock:              deterministic answer for tests and demos; never use in production

import { config } from '@/server/config'
import { analysisJsonSchema, promptFor } from './schema'
import { claudeProvider } from './claude'

export interface VisionProvider {
  id: string
  model: string
  /** Images leave the user's server. The UI must say so and ask for consent. */
  thirdParty: boolean
  /** a meal photo by default; `task` asks something else of the same model (a nutrition label) */
  analyze(jpegBase64: string, signal: AbortSignal, locale?: string, task?: VisionTask): Promise<unknown>
  /** cheap "can it work?" for the status screen; may not cost anything */
  ping(signal: AbortSignal): Promise<boolean>
  /** the admin's Test button when ping is not a real round trip; no user data goes in */
  test?(signal: AbortSignal): Promise<boolean>
  /** one person's own subscription: only the account it is bound to may spend it */
  personal?: boolean
}

export interface VisionTask {
  kind: 'label'
  prompt: string
  schema: object
}

export class AiProviderError extends Error {
  constructor(
    public kind: 'unavailable' | 'timeout' | 'bad_response',
    message: string,
  ) {
    super(message)
  }
}

async function send(url: string, body: unknown, signal: AbortSignal, headers: Record<string, string> = {}) {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal })
  } catch (e) {
    if (signal.aborted) throw new AiProviderError('timeout', 'The AI provider did not answer in time')
    throw new AiProviderError('unavailable', `The AI provider is unreachable (${(e as Error).message})`)
  }
  if (!res.ok) {
    const text = (await res.text().catch(() => '')).slice(0, 200)
    throw new AiProviderError(res.status === 404 ? 'unavailable' : 'bad_response', `The AI provider answered HTTP ${res.status} ${text}`)
  }
  return res
}

async function post(url: string, body: unknown, signal: AbortSignal, headers: Record<string, string> = {}) {
  return (await send(url, body, signal, headers)).json() as Promise<Record<string, unknown>>
}

/** Where photos go. From the environment, or set by the admin in the app (which then wins). */
export interface AiConfig {
  provider: 'none' | 'ollama' | 'openai-compatible' | 'claude' | 'mock'
  ollamaBaseUrl: string
  ollamaModel: string
  baseUrl: string
  apiKey: string
  model: string
  /** Claude model or alias (sonnet, opus, haiku, claude-sonnet-5, ...) for the claude provider */
  claudeModel: string
  /** images leave this server; users must agree first */
  thirdParty: boolean
}

export function envAiConfig(): AiConfig {
  const c = config()
  return {
    provider: c.AI_PROVIDER,
    ollamaBaseUrl: c.OLLAMA_BASE_URL,
    ollamaModel: c.OLLAMA_MODEL,
    baseUrl: c.OPENAI_COMPAT_BASE_URL ?? '',
    apiKey: c.OPENAI_COMPAT_API_KEY ?? '',
    model: c.OPENAI_COMPAT_MODEL ?? '',
    claudeModel: c.CLAUDE_MODEL,
    thirdParty: c.AI_PROVIDER === 'openai-compatible' || c.AI_PROVIDER === 'claude' ? true : c.AI_IS_THIRD_PARTY,
  }
}

function ollama(c: AiConfig): VisionProvider {
  const base = c.ollamaBaseUrl.replace(/\/$/, '')
  return {
    id: 'ollama',
    model: c.ollamaModel,
    thirdParty: c.thirdParty,
    async analyze(img, signal, locale = 'en', task) {
      // Streamed: a vision model on a small CPU can need several minutes, and a single
      // unstreamed answer would run into Node's 5-minute wait for response headers.
      const res = await send(
        `${base}/api/chat`,
        { model: c.ollamaModel, stream: true, format: task?.schema ?? analysisJsonSchema, options: { temperature: 0, num_ctx: 4096 }, messages: [{ role: 'user', content: task?.prompt ?? promptFor(locale), images: [img] }] },
        signal,
      )
      let out = ''
      let buf = ''
      const take = (line: string) => {
        if (!line.trim()) return
        let j: { message?: { content?: string }; error?: string }
        try {
          j = JSON.parse(line)
        } catch {
          throw new AiProviderError('bad_response', 'Ollama sent something that is not JSON')
        }
        if (j.error) throw new AiProviderError('bad_response', `Ollama: ${j.error}`.slice(0, 200))
        out += j.message?.content ?? ''
      }
      const dec = new TextDecoder()
      try {
        for await (const chunk of res.body ?? []) {
          buf += dec.decode(chunk, { stream: true })
          let i
          while ((i = buf.indexOf('\n')) >= 0) {
            take(buf.slice(0, i))
            buf = buf.slice(i + 1)
          }
        }
      } catch (e) {
        if (e instanceof AiProviderError) throw e
        if (signal.aborted) throw new AiProviderError('timeout', 'The AI provider did not answer in time')
        throw new AiProviderError('unavailable', `The connection to Ollama broke off (${(e as Error).message})`)
      }
      take(buf)
      if (!out) throw new AiProviderError('bad_response', 'Ollama returned no message')
      return out
    },
    async ping(signal) {
      try {
        const res = await fetch(`${base}/api/tags`, { signal })
        if (!res.ok) return false
        const data = (await res.json()) as { models?: { name: string; model?: string }[] }
        const want = c.ollamaModel.includes(':') ? c.ollamaModel : `${c.ollamaModel}:latest`
        return !!data.models?.some((m) => m.name === want || m.model === want || m.name === c.ollamaModel)
      } catch {
        return false
      }
    },
  }
}

function authHeaders(c: AiConfig): Record<string, string> {
  if (!c.apiKey) return {}
  // Anthropic's OpenAI-compatible endpoint takes the bearer token; its model list wants x-api-key
  return /anthropic\.com/.test(c.baseUrl) ? { authorization: `Bearer ${c.apiKey}`, 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01' } : { authorization: `Bearer ${c.apiKey}` }
}

function openaiCompatible(c: AiConfig): VisionProvider {
  const base = c.baseUrl.replace(/\/$/, '')
  const headers = authHeaders(c)
  return {
    id: 'openai-compatible',
    model: c.model,
    thirdParty: c.thirdParty,
    async analyze(img, signal, locale = 'en', task) {
      if (!base || !c.model) throw new AiProviderError('unavailable', 'The provider address and model must be set')
      const r = await post(
        `${base}/chat/completions`,
        {
          model: c.model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: [{ type: 'text', text: (task?.prompt ?? promptFor(locale)) + '\n\nJSON schema:\n' + JSON.stringify(task?.schema ?? analysisJsonSchema) }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${img}` } }] }],
        },
        signal,
        headers,
      )
      const choice = (r.choices as { message?: { content?: string } }[] | undefined)?.[0]
      if (!choice?.message?.content) throw new AiProviderError('bad_response', 'The provider returned no message')
      return choice.message.content
    },
    async ping(signal) {
      if (!base) return false
      try {
        const res = await fetch(`${base}/models`, { headers, signal })
        return res.ok
      } catch {
        return false
      }
    },
  }
}

/** A fixed answer for tests and demos. Says it is a mock in its uncertainties. */
function mock(): VisionProvider {
  return {
    id: 'mock',
    model: 'mock-vision',
    thirdParty: false,
    async analyze(_img, _signal, _locale, task) {
      if (task?.kind === 'label')
        return { isLabel: true, productName: 'Protein bar', brand: 'Mock', per: '100g', servingSize: 45, energyKcal: 380, energyKj: null, fat: 12, saturatedFat: 5, carbohydrate: 32, sugars: 4, fibre: 9, protein: 33, salt: 0.5, sodium: null }
      return {
        isFood: true,
        foods: [
          { name: 'rolled oats', searchTerms: ['oats rolled', 'oatmeal'], estimatedGrams: 60, portionDescription: 'a bowl of oats', confidence: 'high', notes: null },
          { name: 'banana', searchTerms: ['bananas raw'], estimatedGrams: 110, portionDescription: 'one medium banana, sliced', confidence: 'medium', notes: null },
        ],
        uncertainties: ['Mock provider: this answer is canned and does not look at the photo.', 'Milk or water in the oats cannot be seen.'],
      }
    },
    async ping() {
      return true
    },
  }
}

export function visionProvider(c: AiConfig = envAiConfig()): VisionProvider | null {
  switch (c.provider) {
    case 'ollama':
      return ollama(c)
    case 'openai-compatible':
      return openaiCompatible(c)
    case 'claude':
      return claudeProvider(c)
    case 'mock':
      return mock()
    default:
      return null
  }
}
