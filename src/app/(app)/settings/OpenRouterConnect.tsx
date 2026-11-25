'use client'
// "Connect OpenRouter": OpenRouter's PKCE sign-in, so nobody has to make and paste an API key.
//
// In a browser the page goes to OpenRouter and comes back here with a one-time code. In the
// phone apps (server or phone-only, Android and iPhone alike) the sign-in opens in the phone's
// browser, which cannot come back into the app, so OpenRouter shows the code and the person
// pastes it. Either way the server (on the phone-only app: the phone) trades the code and this
// page's verifier for the key (api/v1/admin/ai/openrouter): the key never passes through the page.
import { useEffect, useRef, useState } from 'react'
import Icon from '@/components/Icon'
import { toast, errorText } from '@/components/ui'
import { api, ApiError } from '@/lib/client/api'
import { IS_LOCAL } from '@/lib/client/local'
import { isNativeApp } from '@/lib/client/native'
import type { useApp } from '@/components/AppProvider'

const STORE = 'on.openrouter.pkce'
const BASE = 'https://openrouter.ai/api/v1'
// the verifier is only worth something together with a code, and a code lives 10 minutes
const TTL = 15 * 60_000

type Pending = { verifier: string; state: string; at: number }

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function pending(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Pending | null
    return p && Date.now() - p.at < TTL ? p : null
  } catch {
    return null
  }
}

/** In the apps the sign-in cannot return to the page: OpenRouter shows the code instead. */
function pastesCode(): boolean {
  return IS_LOCAL || isNativeApp()
}

/** Is this the OpenRouter address? */
export const isOpenRouter = (baseUrl: string) => baseUrl.replace(/\/+$/, '') === BASE

export function OpenRouterConnect({ connected, model, onDone, t }: { connected: boolean; model: string; onDone: () => void; t: ReturnType<typeof useApp>['t'] }) {
  const [busy, setBusy] = useState(false)
  const [paste, setPaste] = useState(() => pastesCode() && !!pending())
  const [code, setCode] = useState('')
  const ran = useRef(false)

  const finish = async (c: string) => {
    const p = pending()
    if (!p) {
      toast(t('ai.or.badCode'), true)
      setPaste(false)
      return
    }
    setBusy(true)
    try {
      const r = await api<{ test: { ok: boolean } | null; config: { model: string } }>('/api/v1/admin/ai/openrouter', { body: { code: c.trim(), verifier: p.verifier } })
      localStorage.removeItem(STORE)
      setPaste(false)
      setCode('')
      toast(t('ai.or.on', { model: r.config.model }), r.test ? !r.test.ok : false)
      onDone()
    } catch (e) {
      if (e instanceof ApiError && e.code === 'openrouter_code') {
        localStorage.removeItem(STORE)
        setPaste(false)
        toast(t('ai.or.badCode'), true)
      } else toast(errorText(e, t), true)
    } finally {
      setBusy(false)
    }
  }

  // back from OpenRouter in a browser: ?code=…&state=…
  useEffect(() => {
    if (ran.current || pastesCode()) return
    const q = new URLSearchParams(location.search)
    const c = q.get('code')
    if (!c || !q.get('or')) return
    ran.current = true
    const ok = pending()?.state === q.get('state')
    history.replaceState(null, '', location.pathname + location.hash)
    // after this render: finish() sets state
    if (ok) queueMicrotask(() => void finish(c))
    else toast(t('ai.or.badCode'), true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = async () => {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)))
    const state = b64url(crypto.getRandomValues(new Uint8Array(12)))
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
    localStorage.setItem(STORE, JSON.stringify({ verifier, state, at: Date.now() } satisfies Pending))
    const u = new URL('https://openrouter.ai/auth')
    u.searchParams.set('code_challenge', challenge)
    u.searchParams.set('code_challenge_method', 'S256')
    u.searchParams.set('key_label', 'openNutrition')
    if (pastesCode()) {
      // no callback: OpenRouter shows the code on its page. The app hands a page on another host
      // to the phone's browser (Capacitor, Android and iPhone alike) and stays where it is.
      setPaste(true)
      location.assign(u.toString())
      return
    }
    u.searchParams.set('state', state)
    u.searchParams.set('callback_url', `${location.origin}${location.pathname}?or=1`)
    location.assign(u.toString())
  }

  return (
    <section className="sect">
      <span className="sect-t">{t('ai.or.title')}</span>
      <div className="sect-b p-4">
        {connected ? (
          <p className="small mb-3 flex items-center gap-2"><Icon name="checkCircle" />{t('ai.or.on', { model })}</p>
        ) : (
          <p className="small muted mb-3">{t('ai.or.hint')}</p>
        )}
        {paste ? (
          <>
            <p className="small mb-2">{t('ai.or.paste')}</p>
            <label className="lbl" htmlFor="or-code">{t('ai.or.code')}</label>
            <input id="or-code" className="field on2 mb-3" autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="btn primary mb-2" disabled={busy || code.trim().length < 8} onClick={() => finish(code)}>{busy ? t('common.loading') : t('ai.or.finish')}</button>
            <button className="btn plain sm !w-full" disabled={busy} onClick={start}>{t('ai.or.again')}</button>
          </>
        ) : (
          <button className={'btn ' + (connected ? 'plain' : 'primary')} disabled={busy} onClick={start}>{busy ? t('common.loading') : connected ? t('ai.or.again') : t('ai.or.connect')}</button>
        )}
      </div>
    </section>
  )
}

