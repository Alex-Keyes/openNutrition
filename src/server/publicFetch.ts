// Fetching a page someone pasted (a recipe link) without letting the server be pointed at itself or
// the home network: http(s) only, every hop's address checked (no loopback, private, link-local,
// CGNAT or unique-local ranges), redirects followed by hand, a size and time limit.
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { HttpError } from './http'

function privateV4(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224
}
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip)
  const v6 = ip.toLowerCase()
  if (v6.startsWith('::ffff:')) return privateV4(v6.slice(7))
  return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe8') || v6.startsWith('fe9') || v6.startsWith('fea') || v6.startsWith('feb') || v6.startsWith('ff')
}

async function assertPublic(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new HttpError(400, 'bad_url', 'Only http and https links')
  if (url.username || url.password) throw new HttpError(400, 'bad_url', 'Links with a login are not fetched')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addrs = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address)
  if (!addrs.length) throw new HttpError(400, 'bad_url', 'That address does not exist')
  if (addrs.some(isPrivateAddress)) throw new HttpError(400, 'bad_url', 'Links into private networks are not fetched')
}

/** GET a public page as text, at most `maxBytes`, following up to 3 redirects. */
export async function fetchPublicText(raw: string, { maxBytes = 2_000_000, timeoutMs = 10_000 } = {}): Promise<{ url: string; text: string }> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new HttpError(400, 'bad_url', 'That is not a link')
  }
  const signal = AbortSignal.timeout(timeoutMs)
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url)
    let res: Response
    try {
      res = await fetch(url, { redirect: 'manual', signal, headers: { 'user-agent': 'openNutrition recipe import (self-hosted)', accept: 'text/html,application/xhtml+xml' } })
    } catch {
      throw new HttpError(502, 'fetch_failed', 'Could not reach that page')
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, url)
      continue
    }
    if (!res.ok) throw new HttpError(502, 'fetch_failed', `The page answered ${res.status}`)
    const reader = res.body?.getReader()
    if (!reader) return { url: url.toString(), text: '' }
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > maxBytes) {
        await reader.cancel()
        break
      }
      chunks.push(value)
    }
    return { url: url.toString(), text: new TextDecoder().decode(Buffer.concat(chunks)) }
  }
  throw new HttpError(502, 'fetch_failed', 'Too many redirects')
}
