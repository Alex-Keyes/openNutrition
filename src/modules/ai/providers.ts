// Vision providers. openNutrition works without any of them; AI_PROVIDER=none disables the
// photo workflow and the app falls back to manual entry.
//
//  - ollama:            local/self-hosted Ollama with a vision model (default, free)
//  - openai-compatible: any /chat/completions endpoint that accepts image_url parts
//                       (vLLM, LM Studio, llama.cpp server, or a hosted API you choose)
//  - mock:              deterministic answer for tests and demos; never use in production

import { config } from '@/server/config'
import { analysisJsonSchema, PROMPT } from './schema'

export interface VisionProvider {
  id: string
  model: string
  /** Images leave the user's server. The UI must say so and ask for consent. */
  thirdParty: boolean
  analyze(jpegBase64: string, signal: AbortSignal): Promise<unknown>
  ping(signal: AbortSignal): Promise<boolean>
}

export class AiProviderError extends Error {
  constructor(
    public kind: 'unavailable' | 'timeout' | 'bad_response',
    message: string,
  ) {
    super(message)
  }
}

async function post(url: string, body: unknown, signal: AbortSignal, headers: Record<string, string> = {}) {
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
  return res.json() as Promise<Record<string, unknown>>
}

function ollama(): VisionProvider {
  const c = config()
  const base = c.OLLAMA_BASE_URL.replace(/\/$/, '')
  return {
    id: 'ollama',
    model: c.OLLAMA_MODEL,
    thirdParty: c.AI_IS_THIRD_PARTY,
    async analyze(img, signal) {
      const r = await post(
        `${base}/api/chat`,
        { model: c.OLLAMA_MODEL, stream: false, format: analysisJsonSchema, options: { temperature: 0 }, messages: [{ role: 'user', content: PROMPT, images: [img] }] },
        signal,
      )
      const msg = r.message as { content?: string } | undefined
      if (!msg?.content) throw new AiProviderError('bad_response', 'Ollama returned no message')
      return msg.content
    },
    async ping(signal) {
      try {
        const res = await fetch(`${base}/api/tags`, { signal })
        if (!res.ok) return false
        const data = (await res.json()) as { models?: { name: string; model?: string }[] }
        const want = c.OLLAMA_MODEL.includes(':') ? c.OLLAMA_MODEL : `${c.OLLAMA_MODEL}:latest`
        return !!data.models?.some((m) => m.name === want || m.model === want || m.name === c.OLLAMA_MODEL)
      } catch {
        return false
      }
    },
  }
}

function openaiCompatible(): VisionProvider {
  const c = config()
  const base = (c.OPENAI_COMPAT_BASE_URL ?? '').replace(/\/$/, '')
  const model = c.OPENAI_COMPAT_MODEL ?? ''
  const headers: Record<string, string> = c.OPENAI_COMPAT_API_KEY ? { authorization: `Bearer ${c.OPENAI_COMPAT_API_KEY}` } : {}
  return {
    id: 'openai-compatible',
    model,
    // assume a remote endpoint unless the operator says otherwise
    thirdParty: true,
    async analyze(img, signal) {
      if (!base || !model) throw new AiProviderError('unavailable', 'OPENAI_COMPAT_BASE_URL and OPENAI_COMPAT_MODEL must be set')
      const r = await post(
        `${base}/chat/completions`,
        {
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT + '\n\nJSON schema:\n' + JSON.stringify(analysisJsonSchema) }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${img}` } }] }],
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
    async analyze() {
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

export function visionProvider(): VisionProvider | null {
  switch (config().AI_PROVIDER) {
    case 'ollama':
      return ollama()
    case 'openai-compatible':
      return openaiCompatible()
    case 'mock':
      return mock()
    default:
      return null
  }
}
