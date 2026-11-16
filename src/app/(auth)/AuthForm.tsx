'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { translator } from '@/i18n'
import { api, ApiError } from '@/lib/client/api'
import { passkeyCancelled, passkeysSupported, signInWithPasskey, signUpWithPasskey } from '@/lib/client/passkey'
import { Mark } from '@/components/Logo'
import { Field } from '@/components/ui'
import Icon from '@/components/Icon'
import { browserLocale } from '@/i18n/locales'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const locale = useSyncExternalStore(
    () => () => {},
    browserLocale,
    () => 'en',
  )
  const t = translator(locale)
  const router = useRouter()
  const params = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // passkeys first, like openGym; the password form is the fallback (and the only way without WebAuthn)
  const canPasskey = useSyncExternalStore(
    () => () => {},
    () => passkeysSupported(),
    () => true,
  )
  const [withPassword, setWithPassword] = useState(false)
  const showPassword = withPassword || !canPasskey

  const next = params.get('next')
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') await api('/api/v1/auth/login', { body: { email, password } })
      else {
        await api('/api/v1/auth/register', { body: { email, password, displayName: name, locale } })
      }
      router.replace(mode === 'register' ? '/welcome' : target)
      router.refresh()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  function message(err: unknown): string {
    const e = err as ApiError
    if (e.offline) return t('common.offline')
    if (e.code === 'registration_closed') return t('auth.registrationClosed')
    if (e.code === 'unknown_passkey') return t('auth.passkeyUnknown')
    if (e instanceof ApiError) return e.message
    return t('auth.passkeyFailed')
  }

  async function passkey(e?: React.FormEvent) {
    e?.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') await signInWithPasskey()
      else await signUpWithPasskey(email, name, locale)
      router.replace(mode === 'register' ? '/welcome' : target)
      router.refresh()
    } catch (err) {
      if (!passkeyCancelled(err)) setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="app" style={{ maxWidth: 420, paddingTop: 'calc(var(--sat) + 10vh)' }}>
      <div className="flex flex-col items-center text-center mb-8">
        <Mark size={64} />
        <h1 className="mt-4 text-[1.75rem] font-bold tracking-tight">{mode === 'login' ? t('auth.welcome') : t('auth.create')}</h1>
        <p className="muted mt-1 text-[0.9375rem]">{t('app.tagline')}</p>
      </div>
      {mode === 'login' && canPasskey && (
        <>
          <button className="btn primary" disabled={busy} onClick={() => passkey()}>
            <Icon name="key" /> {busy && !showPassword ? t('common.loading') : t('auth.passkeySignIn')}
          </button>
          <p className="text-center small muted mt-2">{t('auth.passkeyHint')}</p>
        </>
      )}
      <form onSubmit={showPassword ? submit : passkey} noValidate className={mode === 'login' && canPasskey ? 'mt-6' : undefined}>
        {mode === 'register' && (
          <Field label={t('auth.displayName')}>{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />}</Field>
        )}
        {(mode === 'register' || showPassword) && (
          <Field label={t('auth.email')}>
            {(id) => <input id={id} className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete={mode === 'login' ? 'username webauthn' : 'email'} inputMode="email" required />}
          </Field>
        )}
        {showPassword && (
          <Field label={t('auth.password')} hint={mode === 'register' ? t('auth.passwordHint') : undefined}>
            {(id) => (
              <input id={id} className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : undefined} />
            )}
          </Field>
        )}
        {error && (
          <div className="banner bad" role="alert">
            <Icon name="warning" />
            <span>{error}</span>
          </div>
        )}
        {showPassword ? (
          <button className={'btn ' + (mode === 'login' && canPasskey ? 'tinted' : 'primary')} disabled={busy || !email || !password || (mode === 'register' && !name)} style={{ marginTop: 8 }}>
            {busy ? t('common.loading') : mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
          </button>
        ) : (
          mode === 'register' && (
            <>
              <button className="btn primary" disabled={busy || !email || !name} style={{ marginTop: 8 }}>
                <Icon name="key" /> {busy ? t('common.loading') : t('auth.passkeySignUp')}
              </button>
              <p className="text-center small muted mt-2">{t('auth.passkeySignUpHint')}</p>
            </>
          )
        )}
        {canPasskey && (
          <p className="text-center small mt-4">
            <button type="button" className="text-acc-ink hit" onClick={() => { setWithPassword(!withPassword); setError(null) }}>
              {withPassword ? t('auth.usePasskey') : mode === 'login' ? t('auth.usePasswordLogin') : t('auth.usePassword')}
            </button>
          </p>
        )}
      </form>
      <p className="text-center muted small mt-6">
        {mode === 'login' ? (
          <>
            {t('auth.noAccount')} <Link href="/register" className="text-acc-ink">{t('auth.signUp')}</Link>
          </>
        ) : (
          <>
            {t('auth.haveAccount')} <Link href="/login" className="text-acc-ink">{t('auth.signIn')}</Link>
            <br />
            <span className="dim">{t('auth.firstAdmin')}</span>
          </>
        )}
      </p>
      <p className="text-center small mt-8">
        <Link href="/privacy" className="muted">{t('settings.privacy')}</Link>
        <span className="dim"> · </span>
        <Link href="/about" className="muted">{t('settings.about')}</Link>
      </p>
    </main>
  )
}
