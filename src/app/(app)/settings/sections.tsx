'use client'
// The settings pages. The root (settings/page.tsx) lists them; settings/[page] renders one.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useApp } from '@/components/AppProvider'
import Icon from '@/components/Icon'
import { NumberInput, Row, Section, Segmented, Sheet, Switch, toast } from '@/components/ui'
import { LOCALES } from '@/i18n'
import { api, invalidate, useApi } from '@/lib/client/api'
import { addDays, localISO } from '@/lib/client/format'
import type { Targets, User } from '@/lib/client/types'
import type { MessageKey } from '@/i18n'

export const PAGES = {
  targets: { title: 'settings.targets', icon: 'target', tint: 'var(--green)' },
  meals: { title: 'settings.meals', icon: 'utensils', tint: 'var(--orange)' },
  general: { title: 'settings.general', icon: 'globe', tint: 'var(--teal)' },
  look: { title: 'settings.theme', icon: 'moon', tint: 'var(--indigo)' },
  photos: { title: 'settings.ai', icon: 'sparkles', tint: 'var(--purple)' },
  data: { title: 'settings.data', icon: 'lock', tint: 'var(--blue)' },
  account: { title: 'settings.account', icon: 'person', tint: 'var(--grey)' },
} as const satisfies Record<string, { title: MessageKey; icon: string; tint: string }>
export type PageId = keyof typeof PAGES

export function usePatchMe() {
  const { setUser } = useApp()
  return async (body: Record<string, unknown>) => {
    try {
      const r = await api<{ user: User }>('/api/v1/me', { method: 'PATCH', body })
      setUser(r.user)
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
}

export function SettingsPageBody({ page }: { page: PageId }) {
  switch (page) {
    case 'targets':
      return <TargetsPage />
    case 'meals':
      return <MealsPage />
    case 'general':
      return <GeneralPage />
    case 'look':
      return <LookPage />
    case 'photos':
      return <PhotosPage />
    case 'data':
      return <DataPage />
    case 'account':
      return <AccountPage />
  }
}

// ------------------------------------------------------------------ targets --

type TargetsResp = { current: Targets | null; history: { effectiveFrom: string; targets: Targets }[] }

function TargetsPage() {
  const { t, user } = useApp()
  const r = useApi<TargetsResp>('/api/v1/me/targets')
  return (
    <>
      {r.data ? <TargetsForm key={JSON.stringify(r.data.current)} current={r.data.current} kj={user.energyUnit === 'kj'} /> : <div className="sect-b skeleton mb-5" style={{ height: 330 }} />}
      <Section>
        <Row icon="sparkles" tint="var(--green)" title={t('settings.recalc')} subtitle={t('settings.recalcHint')} chevron href="/welcome?step=goal&from=settings" />
      </Section>
      {r.data && r.data.history.length > 1 && (
        <Section title={t('settings.targetsHistory')}>
          {[...r.data.history].reverse().slice(0, 8).map((h) => (
            <TargetHistoryRow key={h.effectiveFrom} from={h.effectiveFrom} targets={h.targets} />
          ))}
        </Section>
      )}
    </>
  )
}

function TargetHistoryRow({ from, targets }: { from: string; targets: Targets }) {
  const { t, fmt } = useApp()
  const parts = [targets.energy !== undefined ? fmt.energy(targets.energy) : null, targets.protein !== undefined ? `${fmt.num(targets.protein, 0)} g ${t('nutrient.protein')}` : null].filter(Boolean)
  return <Row title={t('settings.since', { date: fmt.date(from, { day: 'numeric', month: 'long', year: 'numeric' }) })} subtitle={parts.join(' · ') || '–'} />
}

const TARGET_FIELDS: [keyof Targets, string, string][] = [
  ['energy', 'kcal', 'var(--ring-energy)'],
  ['protein', 'g', 'var(--protein)'],
  ['carbohydrate', 'g', 'var(--carbs)'],
  ['fat', 'g', 'var(--fat)'],
  ['fibre', 'g', 'var(--grey)'],
  ['sugars', 'g', 'var(--grey)'],
  ['sodium', 'mg', 'var(--grey)'],
]

function TargetsForm({ current, kj }: { current: Targets | null; kj: boolean }) {
  const { t, fmt } = useApp()
  const conv = (v: number | undefined) => (v === undefined ? null : kj ? Math.round(v * 4.184) : v)
  const initial = Object.fromEntries(TARGET_FIELDS.map(([k]) => [k, k === 'energy' ? conv(current?.energy) : (current?.[k] ?? null)])) as Record<string, number | null>
  const [vals, setVals] = useState(initial)
  const today = localISO()
  const [from, setFrom] = useState(today)
  const [busy, setBusy] = useState(false)
  const dateRef = useRef<HTMLInputElement>(null)
  const dirty = JSON.stringify(vals) !== JSON.stringify(initial) || from !== today
  async function save() {
    const targets: Record<string, number> = {}
    for (const [k, v] of Object.entries(vals)) if (v !== null) targets[k] = k === 'energy' && kj ? v / 4.184 : v
    setBusy(true)
    try {
      await api('/api/v1/me/targets', { method: 'PUT', body: { effectiveFrom: from, targets } })
      invalidate('/api/v1/me/targets', '/api/v1/analytics/')
      toast(t('common.saved'))
    } catch (e) {
      toast((e as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  const fromLabel = from === today ? t('common.today') : from === addDays(today, -1) ? t('common.yesterday') : fmt.date(from, { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <>
      <section className="sect" id="targets">
        <div className="sect-b">
          {TARGET_FIELDS.map(([k, u, c]) => (
            <label key={k} className="lrow t-row" htmlFor={'t-' + k}>
              <span className="t-dot" style={{ background: c }} />
              <span className="lrow-m"><span className="lrow-t">{t(`nutrient.${k}` as MessageKey)}</span></span>
              <NumberInput id={'t-' + k} className="t-in num" value={vals[k]} onChange={(v) => setVals((s) => ({ ...s, [k]: v }))} placeholder="–" ariaLabel={`${t(`nutrient.${k}` as MessageKey)} (${k === 'energy' && kj ? 'kJ' : u})`} />
              <span className="t-u">{k === 'energy' && kj ? 'kJ' : u}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="sect">
        <div className="sect-b">
          <div className="lrow">
            <span className="lrow-i" style={{ '--tint': 'var(--red)' } as React.CSSProperties}><Icon name="calendar" /></span>
            <span className="lrow-m"><span className="lrow-t">{t('settings.targetsFrom')}</span></span>
            <span className="pill-date">
              {fromLabel}
              <input
                ref={dateRef}
                type="date"
                value={from}
                max={addDays(today, 365)}
                aria-label={t('settings.targetsFrom')}
                onClick={(e) => {
                  try {
                    ;(e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()
                  } catch {}
                }}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
              />
            </span>
          </div>
        </div>
        <div className="sect-f">{from < today ? t('settings.targetsPast') : t('settings.targetsHint')}</div>
      </section>
      <div className={'save-bar' + (dirty ? ' show' : '')}>
        <button className="btn primary" onClick={save} disabled={busy || !dirty}>{t('common.save')}</button>
      </div>
    </>
  )
}

// -------------------------------------------------------------------- meals --

function MealsPage() {
  const { t, user } = useApp()
  const patch = usePatchMe()
  const [slots, setSlots] = useState(user.settings.mealSlots)
  const dirty = JSON.stringify(slots) !== JSON.stringify(user.settings.mealSlots)
  return (
    <>
      <Section footer={t('settings.mealsHint')}>
        {slots.map((s, i) => (
          <div key={s.id} className="lrow">
            <span className="lrow-i" style={{ '--tint': 'var(--orange)' } as React.CSSProperties}><Icon name="utensils" /></span>
            <input className="t-name" value={s.name} onChange={(e) => setSlots((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} aria-label={t('common.name')} />
            <button className="iconbtn !bg-transparent !text-[var(--red)]" disabled={slots.length <= 1} onClick={() => setSlots((x) => x.filter((_, j) => j !== i))} aria-label={t('common.delete')}><Icon name="minus" /></button>
          </div>
        ))}
        <button className="lrow tap acc" onClick={() => setSlots((x) => [...x, { id: `meal_${Date.now().toString(36)}`, name: t('settings.addMeal') }])} disabled={slots.length >= 10}>
          <span className="lrow-i"><Icon name="plus" /></span>
          <span className="lrow-t">{t('settings.addMeal')}</span>
        </button>
      </Section>
      <div className={'save-bar' + (dirty ? ' show' : '')}>
        <button className="btn primary" disabled={!dirty || slots.some((s) => !s.name.trim())} onClick={() => patch({ settings: { mealSlots: slots.map((s) => ({ ...s, name: s.name.trim() })) } }).then(() => toast(t('common.saved')))}>
          {t('common.save')}
        </button>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ general --

function GeneralPage() {
  const { t, user } = useApp()
  const patch = usePatchMe()
  return (
    <>
      <Section title={t('settings.language')}>
        {LOCALES.map((l) => (
          <Row key={l.id} title={l.name} onClick={() => patch({ locale: l.id })}>
            {user.locale === l.id && <span className="text-acc text-[18px]"><Icon name="check" /></span>}
          </Row>
        ))}
      </Section>
      <Section title={t('settings.units')}>
        <div className="lrow">
          <span className="lrow-i" style={{ '--tint': 'var(--teal)' } as React.CSSProperties}><Icon name="scale" /></span>
          <span className="lrow-m"><span className="lrow-t">{t('settings.unitSystem')}</span></span>
          <span style={{ width: 176 }}><Segmented value={user.unitSystem} onChange={(v) => patch({ unitSystem: v })} options={[{ value: 'metric', label: t('settings.metric') }, { value: 'imperial', label: t('settings.imperial') }]} /></span>
        </div>
        <div className="lrow">
          <span className="lrow-i" style={{ '--tint': 'var(--orange)' } as React.CSSProperties}><Icon name="flame" /></span>
          <span className="lrow-m"><span className="lrow-t">{t('settings.energy')}</span></span>
          <span style={{ width: 120 }}><Segmented value={user.energyUnit} onChange={(v) => patch({ energyUnit: v })} options={[{ value: 'kcal', label: 'kcal' }, { value: 'kj', label: 'kJ' }]} /></span>
        </div>
      </Section>
    </>
  )
}

function LookPage() {
  const { t, user } = useApp()
  const patch = usePatchMe()
  const opts = ['system', 'dark', 'light'] as const
  return (
    <Section>
      {opts.map((v) => (
        <Row key={v} icon={v === 'dark' ? 'moon' : v === 'light' ? 'star' : 'gear'} tint={v === 'dark' ? 'var(--indigo)' : v === 'light' ? 'var(--yellow)' : 'var(--grey)'} title={t(`settings.theme.${v}` as MessageKey)} onClick={() => patch({ theme: v })}>
          {user.theme === v && <span className="text-acc text-[18px]"><Icon name="check" /></span>}
        </Row>
      ))}
    </Section>
  )
}

// ------------------------------------------------------------------- photos --

function PhotosPage() {
  const { t, user } = useApp()
  const patch = usePatchMe()
  const s = useApi<{ enabled: boolean; provider: string; model: string | null; thirdParty: boolean; available: boolean }>('/api/v1/ai/status')
  return (
    <section className="sect" id="ai">
      <div className="sect-b">
        <Row icon="sparkles" tint="var(--purple)" title={t('settings.aiProvider')} value={s.data ? (s.data.enabled ? `${s.data.provider} · ${s.data.model}` : t('settings.aiNone')) : '…'} />
        <div className="lrow">
          <span className="lrow-i" style={{ '--tint': 'var(--blue)' } as React.CSSProperties}><Icon name="shield" /></span>
          <span className="lrow-m"><span className="lrow-t">{t('settings.aiConsent')}</span><span className="lrow-s">{t('settings.aiConsentHint')}</span></span>
          <Switch checked={user.settings.aiPhotoConsent} onChange={(v) => patch({ settings: { aiPhotoConsent: v } })} label={t('settings.aiConsent')} />
        </div>
        <div className="lrow">
          <span className="lrow-i" style={{ '--tint': 'var(--grey)' } as React.CSSProperties}><Icon name="clock" /></span>
          <span className="lrow-m"><span className="lrow-t">{t('settings.retention')}</span></span>
          <select className="sel-plain" value={user.settings.photoRetentionDays} onChange={(e) => patch({ settings: { photoRetentionDays: Number(e.target.value) } })} aria-label={t('settings.retention')}>
            {[0, 1, 7, 30].map((d) => <option key={d} value={d}>{t(`settings.retention.${d}` as MessageKey)}</option>)}
          </select>
        </div>
      </div>
      <div className="sect-f">{s.data?.thirdParty ? t('photo.thirdParty', { provider: s.data.provider, model: s.data.model ?? '' }) : user.settings.photoRetentionDays ? t('photo.retention.days', { n: user.settings.photoRetentionDays }) : t('photo.retention.none')}</div>
    </section>
  )
}

// --------------------------------------------------------------------- data --

function DataPage() {
  const { t, fmt } = useApp()
  const tokens = useApi<{ items: { id: string; name: string; hint: string; createdAt: string; lastUsedAt: string | null }[] }>('/api/v1/me/tokens')
  const [tokOpen, setTokOpen] = useState(false)
  const [tokName, setTokName] = useState('openGym')
  const [newToken, setNewToken] = useState<string | null>(null)
  return (
    <>
      <Section>
        <Row icon="download" tint="var(--blue)" title={t('settings.export')} href="/api/v1/me/export" />
        <Row icon="shield" tint="var(--teal)" title={t('settings.privacy')} chevron href="/privacy" />
      </Section>
      <Section title={t('settings.tokens')} footer={t('settings.tokensHint')}>
        {tokens.data?.items.map((k) => (
          <div key={k.id} className="lrow">
            <span className="lrow-i" style={{ '--tint': 'var(--grey)' } as React.CSSProperties}><Icon name="key" /></span>
            <span className="lrow-m"><span className="lrow-t">{k.name}</span><span className="lrow-s">…{k.hint} · {fmt.date(k.createdAt.slice(0, 10))}</span></span>
            <button className="btn danger xs" onClick={async () => { await api(`/api/v1/me/tokens/${k.id}`, { method: 'DELETE' }); invalidate('/api/v1/me/tokens') }}>{t('settings.revoke')}</button>
          </div>
        ))}
        <button className="lrow tap acc" onClick={() => { setNewToken(null); setTokOpen(true) }}>
          <span className="lrow-i"><Icon name="plus" /></span>
          <span className="lrow-t">{t('settings.newToken')}</span>
        </button>
      </Section>
      <Sheet open={tokOpen} onClose={() => setTokOpen(false)} title={t('settings.newToken')}>
        {newToken ? (
          <>
            <div className="banner"><Icon name="warning" /><span>{t('settings.tokenOnce')}</span></div>
            <code className="block break-all rounded-[10px] bg-surface p-3 mb-3 text-[13px]">{newToken}</code>
            <button className="btn tinted" onClick={() => navigator.clipboard?.writeText(newToken).then(() => toast(t('common.copy')))}><Icon name="copy" /> {t('common.copy')}</button>
          </>
        ) : (
          <>
            <p className="small muted mb-3">{t('settings.tokensHint')}</p>
            <label className="lbl" htmlFor="tok-name">{t('settings.tokenName')}</label>
            <input id="tok-name" className="field on2 mb-3" value={tokName} onChange={(e) => setTokName(e.target.value)} />
            <button className="btn primary" disabled={!tokName.trim()} onClick={async () => {
              const r = await api<{ token: string }>('/api/v1/me/tokens', { body: { name: tokName.trim(), scopes: ['summary:read'] } })
              setNewToken(r.token)
              invalidate('/api/v1/me/tokens')
            }}>{t('settings.newToken')}</button>
          </>
        )}
      </Sheet>
    </>
  )
}

// ------------------------------------------------------------------ account --

function AccountPage() {
  const { t, fmt, user } = useApp()
  const patch = usePatchMe()
  const router = useRouter()
  const sessions = useApi<{ sessions: { current: boolean; lastSeenAt: string; userAgent: string | null }[] }>('/api/v1/me/sessions')
  const [name, setName] = useState(user.displayName)
  const [pwOpen, setPwOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [delPw, setDelPw] = useState('')
  return (
    <>
      <Section title={t('auth.displayName')}>
        <div className="lrow">
          <input className="t-name" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== user.displayName && patch({ displayName: name.trim() }).then(() => toast(t('common.saved')))} aria-label={t('auth.displayName')} />
        </div>
      </Section>
      <Section footer={user.email}>
        <Row icon="key" tint="var(--grey)" title={t('settings.password')} chevron onClick={() => setPwOpen(true)} />
      </Section>
      <Section title={t('settings.sessions')}>
        {sessions.data?.sessions.map((s, i) => (
          <Row key={i} icon="globe" tint="var(--blue)" title={deviceName(s.userAgent)} subtitle={`${fmt.date(s.lastSeenAt.slice(0, 10))}${s.current ? ` · ${t('settings.current')}` : ''}`} />
        ))}
        <Row title={<span className="text-acc">{t('settings.signOutOthers')}</span>} onClick={async () => { await api('/api/v1/me/sessions', { method: 'DELETE' }); invalidate('/api/v1/me/sessions'); toast(t('common.saved')) }} />
      </Section>
      <Section footer={t('settings.deleteHint')}>
        <Row icon="trash" tint="var(--red)" title={t('settings.delete')} danger onClick={() => setDelOpen(true)} />
      </Section>

      <Sheet open={pwOpen} onClose={() => setPwOpen(false)} title={t('settings.password')}>
        <label className="lbl" htmlFor="pw-cur">{t('settings.currentPassword')}</label>
        <input id="pw-cur" type="password" className="field on2 mb-3" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
        <label className="lbl" htmlFor="pw-new">{t('settings.newPassword')}</label>
        <input id="pw-new" type="password" className="field on2 mb-1" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        <p className="small muted mb-3">{t('auth.passwordHint')}</p>
        <button className="btn primary" disabled={!cur || next.length < 10} onClick={async () => {
          try { await api('/api/v1/me/password', { body: { current: cur, next } }); toast(t('common.saved')); setPwOpen(false); setCur(''); setNext('') } catch (e) { toast((e as Error).message, true) }
        }}>{t('common.save')}</button>
      </Sheet>
      <Sheet open={delOpen} onClose={() => setDelOpen(false)} title={t('settings.delete')}>
        <p className="mb-3">{t('settings.deleteHint')}</p>
        <label className="lbl" htmlFor="del-pw">{t('settings.deleteConfirm')}</label>
        <input id="del-pw" type="password" className="field on2 mb-3" value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
        <button className="btn danger" disabled={!delPw} onClick={async () => {
          try { await api('/api/v1/me', { method: 'DELETE', body: { password: delPw } }); router.replace('/register') } catch (e) { toast((e as Error).message, true) }
        }}>{t('settings.delete')}</button>
      </Sheet>
    </>
  )
}

/** "Firefox on Android" from a user-agent string; good enough to tell devices apart. */
function deviceName(ua: string | null): string {
  if (!ua) return '?'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /node|undici/i.test(ua) ? 'API client' : 'Browser'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} · ${os}` : browser
}

export function SettingsLink({ id, value }: { id: PageId; value?: string }) {
  const { t } = useApp()
  const p = PAGES[id]
  return (
    <Link className="lrow tap" href={`/settings/${id}`}>
      <span className="lrow-i" style={{ '--tint': p.tint } as React.CSSProperties}><Icon name={p.icon} /></span>
      <span className="lrow-m"><span className="lrow-t">{t(p.title)}</span></span>
      {value && <span className="lrow-v">{value}</span>}
      <span className="lrow-c"><Icon name="chevronRight" /></span>
    </Link>
  )
}
