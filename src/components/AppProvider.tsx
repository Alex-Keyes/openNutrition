'use client'
// Session, preferences, translations and formatting for every signed-in screen.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { translator, type T } from '@/i18n'
import { api, ApiError } from '@/lib/client/api'
import { makeFormat, type Fmt } from '@/lib/client/format'
import type { User } from '@/lib/client/types'

interface AppCtx {
  user: User
  setUser: (u: User) => void
  t: T
  fmt: Fmt
}

const Ctx = createContext<AppCtx | null>(null)

export function applyTheme(theme: string | undefined) {
  const el = document.documentElement
  if (!theme || theme === 'system') el.removeAttribute('data-theme')
  else el.setAttribute('data-theme', theme)
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [failed, setFailed] = useState<ApiError | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  const load = useCallback(
    () =>
      api<{ user: User }>('/api/v1/me').then(
        (r) => {
          setUser(r.user)
          setFailed(null)
        },
        (e) => {
          if (e instanceof ApiError && e.status === 401) return
          setFailed(e instanceof ApiError ? e : new ApiError(0, 'offline', 'offline'))
        },
      ),
    [],
  )

  useEffect(() => {
    void load()
    const onUnauth = () => router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    window.addEventListener('on:unauthenticated', onUnauth)
    return () => window.removeEventListener('on:unauthenticated', onUnauth)
  }, [load, router, pathname])

  useEffect(() => {
    if (!user) return
    applyTheme(user.theme)
    document.documentElement.lang = user.locale
  }, [user])

  const value = useMemo(() => {
    if (!user) return null
    return { user, setUser, t: translator(user.locale), fmt: makeFormat({ locale: user.locale, energyUnit: user.energyUnit, unitSystem: user.unitSystem }) }
  }, [user])

  if (!value) {
    if (failed) {
      const t = translator(typeof navigator !== 'undefined' && navigator.language.startsWith('de') ? 'de' : 'en')
      return (
        <div className="app">
          <div className="empty" style={{ marginTop: '30vh' }}>
            <b>{failed.offline ? t('common.offlineShort') : t('common.error')}</b>
            <button className="btn tinted sm" style={{ marginTop: 12 }} onClick={() => void load()}>
              {t('common.retry')}
            </button>
          </div>
        </div>
      )
    }
    return (
      <div className="app" aria-busy="true">
        <div className="skeleton" style={{ height: 40, width: '50%', margin: '24px 0' }} />
        <div className="skeleton" style={{ height: 180, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 120 }} />
      </div>
    )
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp outside AppProvider')
  return c
}
