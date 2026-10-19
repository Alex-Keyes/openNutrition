import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkSetupToken, claimClaude, claudeProvider, claudeStatus, connectClaude, disconnectClaude, LOCKDOWN, scrub, setClaudeSdkForTests, type ClaudeSdk } from '@/modules/ai/claude'
import { envAiConfig, type AiProviderError } from '@/modules/ai/providers'
import { parseAnalysis } from '@/modules/ai/schema'
import { resetConfig } from '@/server/config'

const TOKEN = 'sk-ant-oat01-' + 'A'.repeat(40) + '_unit-secret'
const answer = { isFood: true, foods: [{ name: 'banana', label: 'banana', searchTerms: ['bananas raw'], estimatedGrams: 110, portionDescription: null, confidence: 'high', notes: null }], uncertainties: [] }

/** A stand-in for the Agent SDK: records what it was asked and answers with `reply`. */
function fakeSdk(reply: (opts: Record<string, unknown>) => Promise<Record<string, unknown>[]> | Record<string, unknown>[]) {
  const seen: { options: Record<string, unknown>; messages: { message: { content: { type: string; source?: { data: string; media_type: string }; text?: string }[] } }[]; closed: boolean }[] = []
  const sdk: ClaudeSdk = {
    query({ prompt, options }) {
      const rec = { options, messages: [] as never[], closed: false }
      seen.push(rec)
      const gen = (async function* () {
        for await (const m of prompt) rec.messages.push(m as never)
        for (const m of await reply(options)) yield m
      })()
      return Object.assign(gen, { close: () => void (rec.closed = true) })
    },
  }
  return { sdk, seen }
}
const ok = (result: unknown) => [{ type: 'system', subtype: 'init' }, { type: 'result', subtype: 'success', is_error: false, result: typeof result === 'string' ? result : JSON.stringify(result) }]

let dataDir: string
const env = () => ({ ...envAiConfig(), provider: 'claude' as const, claudeModel: 'sonnet' })

beforeEach(async () => {
  dataDir = mkdtempSync(path.join(tmpdir(), 'on-claude-unit-'))
  process.env.DATA_DIR = dataDir
  resetConfig()
})
afterEach(() => {
  setClaudeSdkForTests(undefined)
  rmSync(dataDir, { recursive: true, force: true })
})
afterAll(() => {
  delete process.env.DATA_DIR
  resetConfig()
})

describe('Claude (subscription) provider', () => {
  it('keeps the runtime locked down: no tools, no settings, no skills, no MCP, one turn, no transcript', () => {
    expect(LOCKDOWN).toEqual({ tools: [], allowedTools: [], settingSources: [], skills: [], mcpServers: {}, strictMcpConfig: true, persistSession: false, permissionMode: 'dontAsk', maxTurns: 1 })
    expect(Object.isFrozen(LOCKDOWN)).toBe(true)
  })

  it('takes setup tokens and turns away API keys and garbage', () => {
    expect(checkSetupToken('  ' + TOKEN + '\n')).toBe(TOKEN)
    expect(() => checkSetupToken('sk-ant-api03-' + 'x'.repeat(40))).toThrow(/API key/)
    expect(() => checkSetupToken('hello')).toThrow(/setup-token/)
    expect(() => checkSetupToken('sk-ant-oat01-abc def ghi jkl mno pqr stu')).toThrow()
  })

  it('stores the token in a 0600 file and never reports it back', async () => {
    await connectClaude(TOKEN, 'Duarte')
    const file = path.join(dataDir, 'claude-token.json')
    expect(statSync(file).mode & 0o777).toBe(0o600)
    const st = await claudeStatus()
    expect(st).toMatchObject({ connected: true, label: 'Duarte', bound: false })
    expect(JSON.stringify(st)).not.toContain('sk-ant')
    await disconnectClaude()
    expect(existsSync(file)).toBe(false)
    expect((await claudeStatus()).connected).toBe(false)
  })

  it('sends the photo as an image block with the strict schema, in a clean child environment', async () => {
    process.env.DATABASE_URL_SHOULD_NOT_LEAK = 'postgres://secret'
    await connectClaude(TOKEN, null)
    const { sdk, seen } = fakeSdk(() => ok(answer))
    setClaudeSdkForTests(sdk)
    const p = claudeProvider(env())
    expect(p).toMatchObject({ id: 'claude', model: 'sonnet', thirdParty: true, personal: true })
    const out = parseAnalysis(await p.analyze('QUJD', AbortSignal.timeout(5000), 'de'))
    expect(out.foods[0].name).toBe('banana')

    const [call] = seen
    const content = call.messages[0].message.content
    expect(content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } })
    expect(content[1].text).toContain('JSON schema')
    expect(content[1].text).toContain('German')
    const o = call.options
    for (const [k, v] of Object.entries(LOCKDOWN)) expect(o[k], k).toEqual(v)
    expect(o.model).toBe('sonnet')
    const childEnv = o.env as Record<string, string>
    expect(childEnv.CLAUDE_CODE_OAUTH_TOKEN).toBe(TOKEN)
    expect(Object.keys(childEnv).sort()).toEqual(['CLAUDE_AGENT_SDK_CLIENT_APP', 'CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CONFIG_DIR', 'DISABLE_AUTOUPDATER', 'DISABLE_TELEMETRY', 'HOME', 'PATH', 'TMPDIR'])
    // the job's home is a throwaway directory, gone afterwards
    expect(o.cwd).toBe(childEnv.HOME)
    expect(existsSync(o.cwd as string)).toBe(false)
    expect(call.closed).toBe(true)
    delete process.env.DATABASE_URL_SHOULD_NOT_LEAK
  })

  it('passes a label task through with its own prompt and schema', async () => {
    await connectClaude(TOKEN, null)
    const { sdk, seen } = fakeSdk(() => ok({ isLabel: false }))
    setClaudeSdkForTests(sdk)
    await claudeProvider(env()).analyze('QUJD', AbortSignal.timeout(5000), 'en', { kind: 'label', prompt: 'Read the label', schema: { type: 'object', required: ['isLabel'] } })
    expect(seen[0].messages[0].message.content[1].text).toMatch(/^Read the label[\s\S]*"isLabel"/)
  })

  it('says clearly what went wrong, without ever repeating the token', async () => {
    await connectClaude(TOKEN, null)
    const p = claudeProvider(env())
    setClaudeSdkForTests(fakeSdk(() => [{ type: 'result', subtype: 'success', is_error: true, result: 'Claude AI usage limit reached|1760000000' }]).sdk)
    await expect(p.analyze('QUJD', AbortSignal.timeout(5000))).rejects.toMatchObject({ kind: 'unavailable', message: expect.stringMatching(/usage limit/) })

    setClaudeSdkForTests(fakeSdk(() => [{ type: 'result', subtype: 'success', is_error: true, result: `API Error: 401 invalid token ${TOKEN}` }]).sdk)
    const e = (await p.analyze('QUJD', AbortSignal.timeout(5000)).catch((x) => x)) as AiProviderError
    expect(e.kind).toBe('unavailable')
    expect(e.message).toMatch(/token/)
    expect(e.message).not.toContain(TOKEN)

    setClaudeSdkForTests(fakeSdk(() => { throw new Error(`spawn failed with ${TOKEN}`) }).sdk)
    const e2 = (await p.analyze('QUJD', AbortSignal.timeout(5000)).catch((x) => x)) as AiProviderError
    expect(e2.message).not.toContain('sk-ant')

    setClaudeSdkForTests(fakeSdk(() => [{ type: 'result', subtype: 'error_max_turns', errors: [] }]).sdk)
    await expect(p.analyze('QUJD', AbortSignal.timeout(5000))).rejects.toMatchObject({ kind: 'bad_response' })

    expect(scrub(`x ${TOKEN} y`)).toBe('x [token] y')
  })

  it('stops the runtime when the analysis is cancelled or times out', async () => {
    await connectClaude(TOKEN, null)
    let childAbort: AbortController | undefined
    setClaudeSdkForTests(
      fakeSdk(async (o) => {
        childAbort = o.abortController as AbortController
        await new Promise((r) => childAbort!.signal.addEventListener('abort', r))
        throw new Error('aborted')
      }).sdk,
    )
    const cancel = new AbortController()
    const run = claudeProvider(env()).analyze('QUJD', cancel.signal)
    setTimeout(() => cancel.abort(), 20)
    await expect(run).rejects.toMatchObject({ kind: 'timeout' })
    expect(childAbort?.signal.aborted).toBe(true)
  })

  it('without the runtime or a token: not available, and ping costs nothing', async () => {
    setClaudeSdkForTests(null)
    const p = claudeProvider(env())
    expect(await p.ping(AbortSignal.timeout(1000))).toBe(false)
    await expect(p.analyze('QUJD', AbortSignal.timeout(1000))).rejects.toMatchObject({ kind: 'unavailable', message: expect.stringMatching(/not installed/) })
    const { sdk, seen } = fakeSdk(() => ok(answer))
    setClaudeSdkForTests(sdk)
    expect(await p.ping(AbortSignal.timeout(1000))).toBe(false) // no token yet
    await expect(p.analyze('QUJD', AbortSignal.timeout(1000))).rejects.toMatchObject({ kind: 'unavailable', message: expect.stringMatching(/No Claude token/) })
    await connectClaude(TOKEN, null)
    expect(await p.ping(AbortSignal.timeout(1000))).toBe(true)
    expect(seen).toHaveLength(0) // neither ping nor a refusal started the runtime
    expect(await p.test!(AbortSignal.timeout(1000))).toBe(true)
    expect(seen[0].messages[0].message.content.some((b) => b.type === 'image')).toBe(false) // the test sends no photo
  })

  it('binds to the first account that spends it, one claim at a time', async () => {
    await connectClaude(TOKEN, null)
    const results = await Promise.all([claimClaude('user-a'), claimClaude('user-b'), claimClaude('user-a')])
    expect(results).toEqual([true, false, true])
    expect(JSON.parse(await readFile(path.join(dataDir, 'claude-token.json'), 'utf8')).boundUserId).toBe('user-a')
    // a new token is a new subscription: the binding starts over
    await connectClaude(TOKEN, 'new')
    expect(await claimClaude('user-b')).toBe(true)
  })
})
