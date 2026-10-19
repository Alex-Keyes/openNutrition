// "Claude (subscription)": meal photos and nutrition labels read by Claude, paid for by the
// owner's own Claude Pro or Max plan instead of a metered API key.
//
// How: the Claude Agent SDK starts the Claude Code runtime as a child process and hands it the
// long-lived token from `claude setup-token` (CLAUDE_CODE_OAUTH_TOKEN). The same idea as the
// openGym Coach (api/coach/adapters/claude.js there), with the same rules:
//
//  - The token lives on the server only: one file under DATA_DIR with mode 0600, never in the
//    database, never in an API response, never in a log line. Reads say "connected, added on,
//    label" and nothing else.
//  - The child gets an environment built from nothing (no DATABASE_URL, no secrets of this
//    process), an empty throwaway HOME as its working directory, and no tools at all: no Read,
//    no Bash, no MCP servers, no settings or skills from the host. It can look at the photo it
//    is sent and answer in text. That is the whole job.
//  - A subscription belongs to one person. The token binds to the first account that spends it
//    and every other account is refused with a clear message, rather than quietly using somebody
//    else's plan.
//  - The SDK is optional. The default Docker image does not carry it (it is about 280 MB); the
//    `app-claude` target does. Without it this provider reports itself as not installed instead
//    of crashing anything.

import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Options } from '@anthropic-ai/claude-agent-sdk'
import { config } from '@/server/config'
import { HttpError } from '@/server/http'
import type { AiConfig, VisionProvider } from './providers'
import { AiProviderError } from './providers'
import { analysisJsonSchema, promptFor } from './schema'

const PKG = '@anthropic-ai/claude-agent-sdk'
/** what the model is used for when the admin picks nothing: the current Sonnet, by alias */
export const CLAUDE_DEFAULT_MODEL = 'sonnet'

/**
 * The options that keep the runtime in a text-in, JSON-out lane. Exported so a test asserts
 * them by value: re-enabling one is a red build, not a quiet capability grant.
 */
export const LOCKDOWN = Object.freeze({
  tools: [] as string[], // "Disable all built-in tools": no Read, Bash, Grep, WebFetch
  allowedTools: [] as string[],
  settingSources: [] as never[], // nothing from ~/.claude or a project can widen the line above
  skills: [] as string[],
  mcpServers: {},
  strictMcpConfig: true,
  persistSession: false, // no transcript of anybody's dinner left on disk
  permissionMode: 'dontAsk' as const,
  maxTurns: 1,
}) satisfies Partial<Options>

const SYSTEM_PROMPT =
  'You are the vision step inside a nutrition tracking app. You get one photo and one instruction. ' +
  'Answer with a single JSON object that matches the given schema, no prose, no code fences. You have no tools and need none.'

// ------------------------------------------------------------------ the SDK --

/** The part of the SDK this provider uses; a test hands in a stand-in with the same shape. */
export interface ClaudeSdk {
  query(params: { prompt: AsyncIterable<unknown>; options: Record<string, unknown> }): AsyncIterable<Record<string, unknown>> & { close?: () => void }
}

let sdkCache: ClaudeSdk | null | undefined
let sdkOverride: ClaudeSdk | null | undefined

/** Resolve the SDK, or null when this image was built without it. Never throws. */
async function sdk(): Promise<ClaudeSdk | null> {
  if (sdkOverride !== undefined) return sdkOverride
  if (sdkCache !== undefined) return sdkCache
  try {
    // left as a runtime import: the default image has no such package and must still build
    sdkCache = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ PKG)) as ClaudeSdk
  } catch {
    sdkCache = null
  }
  return sdkCache
}

/** Tests: a stand-in for the SDK (null = "not installed"), undefined to go back to the real one. */
export function setClaudeSdkForTests(fake: ClaudeSdk | null | undefined) {
  sdkOverride = fake
}

export async function claudeRuntimeInstalled() {
  return (await sdk()) !== null
}

// ---------------------------------------------------------- the credential --

interface StoredToken {
  token: string
  label: string | null
  addedAt: string
  /** the one account allowed to spend this subscription; set on first use */
  boundUserId: string | null
}

const tokenFile = () => path.join(config().DATA_DIR, 'claude-token.json')

async function readStored(): Promise<StoredToken | null> {
  try {
    const s = JSON.parse(await readFile(tokenFile(), 'utf8')) as StoredToken
    return typeof s.token === 'string' && s.token ? s : null
  } catch {
    return null
  }
}

async function writeStored(s: StoredToken) {
  const file = tokenFile()
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.${process.pid}.tmp`
  await writeFile(tmp, JSON.stringify(s), { mode: 0o600 })
  await rename(tmp, file)
}

/** A setup token, not an API key: those belong in "Online service" with Anthropic's endpoint. */
export function checkSetupToken(raw: string): string {
  const token = raw.trim()
  if (/^sk-ant-api/.test(token)) throw new HttpError(400, 'invalid_token', 'That is an API key, not a subscription token. Use "Online service" with Anthropic for API keys, or run claude setup-token for this one.')
  if (!/^sk-ant-[A-Za-z0-9_-]{20,500}$/.test(token)) throw new HttpError(400, 'invalid_token', 'That does not look like a token from claude setup-token (it starts with sk-ant-).')
  return token
}

export async function connectClaude(rawToken: string, label: string | null) {
  const token = checkSetupToken(rawToken)
  // a new token is a new subscription: nobody has spent it yet, so nobody is bound to it
  await writeStored({ token, label: label?.trim() || null, addedAt: new Date().toISOString(), boundUserId: null })
}

export async function disconnectClaude() {
  await rm(tokenFile(), { force: true })
}

/** What the admin screen may know about the token. Never the token, not even its last digits. */
export async function claudeStatus() {
  const s = await readStored()
  return { connected: !!s, label: s?.label ?? null, addedAt: s?.addedAt ?? null, bound: !!s?.boundUserId, installed: await claudeRuntimeInstalled() }
}

export const PERSONAL_REFUSAL = 'Photo analysis here runs on one person\'s own Claude subscription, and that person is not you. Add the foods by search, or ask the admin about another provider.'

/** Is `userId` the subscription's owner? Binds it to them when nobody has used it yet. */
let claiming: Promise<unknown> = Promise.resolve()
export function claimClaude(userId: string): Promise<boolean> {
  // one at a time, so two accounts trying at the same moment cannot both become the owner
  const next = claiming.then(async () => {
    const s = await readStored()
    if (!s) return true // nothing to spend; the provider says "not connected" on its own
    if (s.boundUserId) return s.boundUserId === userId
    await writeStored({ ...s, boundUserId: userId })
    return true
  })
  claiming = next.catch(() => {})
  return next
}

/** Without binding: may this user use it (for the status screen)? */
export async function claudeUsableBy(userId: string): Promise<boolean> {
  const s = await readStored()
  return !s?.boundUserId || s.boundUserId === userId
}

// ------------------------------------------------------------------ the job --

/** Error text from the runtime, with anything token-shaped removed before it is stored or shown. */
export function scrub(text: string) {
  return text.replace(/sk-ant-[A-Za-z0-9_-]+/g, '[token]').replace(/\s+/g, ' ').trim().slice(0, 200)
}

function classify(text: string): AiProviderError {
  const t = scrub(text)
  if (/usage limit|rate.?limit|429|overloaded|529|limit reached|out of (extra )?usage/i.test(t)) return new AiProviderError('unavailable', 'The Claude subscription is at its usage limit for now. Try again later')
  if (/401|403|unauthori[sz]ed|invalid.*(token|api key|credential)|oauth|log ?in|authenticat/i.test(t)) return new AiProviderError('unavailable', 'Claude did not accept the token. The admin can paste a new one from claude setup-token')
  return new AiProviderError('bad_response', `Claude: ${t || 'no answer'}`)
}

async function* oneMessage(content: unknown[]) {
  yield { type: 'user', message: { role: 'user', content }, parent_tool_use_id: null }
}

/**
 * One round trip through the runtime. Returns the model's answer text (or structured output).
 * `content` is the user message: an image block and the instruction.
 */
async function run(model: string, content: unknown[], signal: AbortSignal): Promise<unknown> {
  const m = await sdk()
  if (!m) throw new AiProviderError('unavailable', 'The Claude runtime is not installed in this image. Build the app-claude target')
  const s = await readStored()
  if (!s) throw new AiProviderError('unavailable', 'No Claude token is connected. The admin adds one in Settings')
  if (signal.aborted) throw new AiProviderError('timeout', 'The AI provider did not answer in time')

  const home = await mkdtemp(path.join(tmpdir(), 'on-claude-'))
  const abortController = new AbortController()
  const stop = () => abortController.abort()
  signal.addEventListener('abort', stop, { once: true })
  // built from nothing on purpose: the child must not inherit DATABASE_URL or anything else
  const env: Record<string, string> = {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: home,
    TMPDIR: home,
    CLAUDE_CONFIG_DIR: home,
    CLAUDE_CODE_OAUTH_TOKEN: s.token,
    CLAUDE_AGENT_SDK_CLIENT_APP: 'opennutrition/0.1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    DISABLE_AUTOUPDATER: '1',
    DISABLE_TELEMETRY: '1',
  }
  let q: ReturnType<ClaudeSdk['query']> | undefined
  let answer: unknown
  let failure: AiProviderError | null = null
  try {
    q = m.query({
      prompt: oneMessage(content),
      options: { ...LOCKDOWN, abortController, cwd: home, env, model: model || CLAUDE_DEFAULT_MODEL, systemPrompt: SYSTEM_PROMPT, stderr: () => {} },
    })
    for await (const msg of q) {
      if (msg.type !== 'result') continue
      if (msg.subtype === 'success' && !msg.is_error) answer = msg.structured_output ?? msg.result
      else if (msg.subtype === 'success') failure = classify(String(msg.result ?? ''))
      else failure = classify(`${String(msg.subtype)} ${Array.isArray(msg.errors) ? msg.errors.join(' ') : ''}`)
      break
    }
  } catch (e) {
    if (signal.aborted) throw new AiProviderError('timeout', 'The AI provider did not answer in time')
    throw e instanceof AiProviderError ? e : classify((e as Error).message ?? String(e))
  } finally {
    signal.removeEventListener('abort', stop)
    try {
      q?.close?.()
    } catch {
      // already gone
    }
    await rm(home, { recursive: true, force: true }).catch(() => {})
  }
  if (signal.aborted) throw new AiProviderError('timeout', 'The AI provider did not answer in time')
  if (failure) throw failure
  if (answer === undefined || answer === '') throw new AiProviderError('bad_response', 'Claude returned no answer')
  return answer
}

export function claudeProvider(c: AiConfig): VisionProvider {
  const model = c.claudeModel || CLAUDE_DEFAULT_MODEL
  return {
    id: 'claude',
    model,
    thirdParty: true, // photos go to Anthropic
    personal: true,
    async analyze(img, signal, locale = 'en', task) {
      const text = (task?.prompt ?? promptFor(locale)) + '\n\nJSON schema:\n' + JSON.stringify(task?.schema ?? analysisJsonSchema)
      return run(model, [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } }, { type: 'text', text }], signal)
    },
    /** cheap: no round trip (the status screen asks often and every call would cost usage) */
    async ping() {
      return (await claudeRuntimeInstalled()) && !!(await readStored())
    },
    /** the admin's Test button: one real round trip, with no user data in it */
    async test(signal) {
      // any answer at all proves the runtime, the token and the model; errors throw with a reason
      await run(model, [{ type: 'text', text: 'Connection test. Answer with {"ok":true}' }], signal)
      return true
    },
  }
}
