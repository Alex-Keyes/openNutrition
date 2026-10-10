'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { translator } from '@/i18n'
import { api, ApiError } from '@/lib/client/api'
import { Mark } from '@/components/Logo'
import { Field } from '@/components/ui'
import Icon from '@/components/Icon'

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const locale = useSyncExternalStore(
    () => () => {},
    () => (navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'),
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

  const next = params.get('next')
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'login') await api('/api/v1/auth/login', { body: { email, password } })
      else {
        await api('/api/v1/auth/register', { body: { email, password, displayName: name } })
        if (locale === 'de') await api('/api/v1/me', { method: 'PATCH', body: { locale: 'de' } })
      }
      router.replace(mode === 'register' ? '/settings?welcome=1' : target)
      router.refresh()
    } catch (err) {
      const e = err as ApiError
      setError(e.offline ? t('common.offline') : e.code === 'registration_closed' ? t('auth.registrationClosed') : e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="app" style={{ maxWidth: 420, paddingTop: 'calc(var(--sat) + 10vh)' }}>
      <div className="flex flex-col items-center text-center mb-8">
        <Mark size={64} />
        <h1 className="mt-4 text-[28px] font-bold tracking-tight">{mode === 'login' ? t('auth.welcome') : t('auth.create')}</h1>
        <p className="muted mt-1 text-[15px]">{t('app.tagline')}</p>
      </div>
      <form onSubmit={submit} noValidate>
        {mode === 'register' && (
          <Field label={t('auth.displayName')}>{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />}</Field>
        )}
        <Field label={t('auth.email')}>
          {(id) => <input id={id} className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />}
        </Field>
        <Field label={t('auth.password')} hint={mode === 'register' ? t('auth.passwordHint') : undefined}>
          {(id) => (
            <input id={id} className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 10 : undefined} />
          )}
        </Field>
        {error && (
          <div className="banner bad" role="alert">
            <Icon name="warning" />
            <span>{error}</span>
          </div>
        )}
        <button className="btn primary" disabled={busy || !email || !password || (mode === 'register' && !name)} style={{ marginTop: 8 }}>
          {busy ? t('common.loading') : mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
        </button>
      </form>
      <p className="text-center muted small mt-6">
        {mode === 'login' ? (
          <>
            {t('auth.noAccount')} <Link href="/register" className="text-acc">{t('auth.signUp')}</Link>
          </>
        ) : (
          <>
            {t('auth.haveAccount')} <Link href="/login" className="text-acc">{t('auth.signIn')}</Link>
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
