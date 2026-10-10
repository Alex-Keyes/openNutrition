'use client'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useApp } from '@/components/AppProvider'
import Icon from '@/components/Icon'
import { Header, NumberInput, Row, Section, Segmented, Sheet, Switch, toast } from '@/components/ui'
import { LOCALES } from '@/i18n'
import { api, invalidate, useApi } from '@/lib/client/api'
import { localISO } from '@/lib/client/format'
import type { Targets, User } from '@/lib/client/types'
import type { MessageKey } from '@/i18n'

export default function SettingsPage() {
  const { t, user, setUser } = useApp()
  const router = useRouter()
  const params = useSearchParams()
  const welcome = params.get('welcome') === '1'

  async function patch(body: Record<string, unknown>) {
    try {
      const r = await api<{ user: User }>('/api/v1/me', { method: 'PATCH', body })
      setUser(r.user)
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  async function signOut() {
    await api('/api/v1/auth/logout', { method: 'POST' }).catch(() => {})
    router.replace('/login')
  }

  return (
    <>
      <Header title={t('settings.title')} sub={`${user.displayName} · ${user.email}`} />
      {welcome && <div className="banner info"><Icon name="sparkles" /><span>{t('settings.targetsHint')}</span></div>}
      <TargetsSection />

      <Section title={t('settings.units')}>
        <div className="lrow"><span className="lrow-m"><span className="lrow-t">{t('settings.unitSystem')}</span></span>
          <span style={{ width: 190 }}><Segmented value={user.unitSystem} onChange={(v) => patch({ unitSystem: v })} options={[{ value: 'metric', label: t('settings.metric') }, { value: 'imperial', label: t('settings.imperial') }]} /></span>
        </div>
        <div className="lrow"><span className="lrow-m"><span className="lrow-t">{t('settings.energy')}</span></span>
          <span style={{ width: 140 }}><Segmented value={user.energyUnit} onChange={(v) => patch({ energyUnit: v })} options={[{ value: 'kcal', label: 'kcal' }, { value: 'kj', label: 'kJ' }]} /></span>
        </div>
        <div className="lrow"><span className="lrow-m"><span className="lrow-t">{t('settings.language')}</span></span>
          <select className="field on2 !py-1.5 !w-auto" value={user.locale} onChange={(e) => patch({ locale: e.target.value })} aria-label={t('settings.language')}>
            {LOCALES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        <div className="lrow"><span className="lrow-m"><span className="lrow-t">{t('settings.theme')}</span></span>
          <span style={{ width: 220 }}><Segmented value={user.theme} onChange={(v) => patch({ theme: v })} options={(['system', 'dark', 'light'] as const).map((v) => ({ value: v, label: t(`settings.theme.${v}` as MessageKey) }))} /></span>
        </div>
      </Section>

      <MealsSection patch={patch} />
      <AiSection patch={patch} />
      <DataSection />

      <Section>
        <Row icon="book" tint="var(--indigo)" title={t('settings.about')} chevron href="/about" />
        <Row icon="shield" tint="var(--teal)" title={t('settings.privacy')} chevron href="/privacy" />
        {user.role === 'admin' && <Row icon="checkCircle" tint="var(--orange)" title={t('settings.moderation')} chevron href="/admin" />}
      </Section>
      <Section>
        <Row icon="signOut" tint="var(--grey)" title={t('auth.signOut')} onClick={signOut} />
      </Section>
      <p className="text-center small dim mb-6">openNutrition · {t('settings.version', { v: process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0' })}</p>
    </>
  )
}

function TargetsSection() {
  const { t, user } = useApp()
  const r = useApi<{ current: Targets | null; history: { effectiveFrom: string; targets: Targets }[] }>('/api/v1/me/targets')
  return (
    <section className="sect" id="targets">
      <span className="sect-t">{t('settings.targets')}</span>
      {r.data ? <TargetsForm key={JSON.stringify(r.data.current)} current={r.data.current} kj={user.energyUnit === 'kj'} /> : <div className="sect-b skeleton" style={{ height: 200 }} />}
      <div className="sect-f">{t('settings.targetsHint')}</div>
    </section>
  )
}

function TargetsForm({ current, kj }: { current: Targets | null; kj: boolean }) {
  const { t } = useApp()
  const conv = (v: number | undefined) => (v === undefined ? null : kj ? Math.round(v * 4.184) : v)
  const [vals, setVals] = useState<Record<string, number | null>>({
    energy: conv(current?.energy),
    protein: current?.protein ?? null,
    carbohydrate: current?.carbohydrate ?? null,
    fat: current?.fat ?? null,
    fibre: current?.fibre ?? null,
    sugars: current?.sugars ?? null,
    sodium: current?.sodium ?? null,
  })
  const [from, setFrom] = useState(localISO())
  async function save() {
    const targets: Record<string, number> = {}
    for (const [k, v] of Object.entries(vals)) if (v !== null) targets[k] = k === 'energy' && kj ? v / 4.184 : v
    try {
      await api('/api/v1/me/targets', { method: 'PUT', body: { effectiveFrom: from, targets } })
      invalidate('/api/v1/me/targets', '/api/v1/analytics/')
      toast(t('common.saved'))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  const fields: [string, string][] = [['energy', kj ? 'kJ' : 'kcal'], ['protein', 'g'], ['carbohydrate', 'g'], ['fat', 'g'], ['fibre', 'g'], ['sugars', 'g'], ['sodium', 'mg']]
  return (
    <div className="sect-b p-4">
      <div className="form-grid mb-3">
        {fields.map(([k, u]) => (
          <div key={k}>
            <label className="lbl" htmlFor={'t-' + k}>{t(`nutrient.${k}` as MessageKey)} ({u})</label>
            <NumberInput id={'t-' + k} className="field on2" value={vals[k]} onChange={(v) => setVals((s) => ({ ...s, [k]: v }))} placeholder="–" />
          </div>
        ))}
        <div>
          <label className="lbl" htmlFor="t-from">{t('settings.targetsFrom')}</label>
          <input id="t-from" type="date" className="field on2" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </div>
      </div>
      <button className="btn tinted" onClick={save}>{t('common.save')}</button>
    </div>
  )
}

function MealsSection({ patch }: { patch: (b: Record<string, unknown>) => Promise<void> }) {
  const { t, user } = useApp()
  const [slots, setSlots] = useState(user.settings.mealSlots)
  const dirty = JSON.stringify(slots) !== JSON.stringify(user.settings.mealSlots)
  return (
    <Section title={t('settings.meals')} footer={t('settings.mealsHint')}>
      {slots.map((s, i) => (
        <div key={s.id} className="lrow">
          <input className="field on2 !py-2" value={s.name} onChange={(e) => setSlots((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} aria-label={t('common.name')} />
          <button className="iconbtn" disabled={slots.length <= 1} onClick={() => setSlots((x) => x.filter((_, j) => j !== i))} aria-label={t('common.delete')}><Icon name="trash" /></button>
        </div>
      ))}
      <div className="lrow gap-2">
        <button className="btn plain sm !px-0" onClick={() => setSlots((x) => [...x, { id: `meal_${Date.now().toString(36)}`, name: t('settings.addMeal') }])} disabled={slots.length >= 10}><Icon name="plusCircle" /> {t('settings.addMeal')}</button>
        {dirty && <button className="btn tinted xs ms-auto" disabled={slots.some((s) => !s.name.trim())} onClick={() => patch({ settings: { mealSlots: slots.map((s) => ({ ...s, name: s.name.trim() })) } }).then(() => toast(t('common.saved')))}>{t('common.save')}</button>}
      </div>
    </Section>
  )
}

function AiSection({ patch }: { patch: (b: Record<string, unknown>) => Promise<void> }) {
  const { t, user } = useApp()
  const s = useApi<{ enabled: boolean; provider: string; model: string | null; thirdParty: boolean; available: boolean }>('/api/v1/ai/status')
  return (
    <section className="sect" id="ai">
      <span className="sect-t">{t('settings.ai')}</span>
      <div className="sect-b">
        <Row title={t('settings.aiProvider')} value={s.data ? (s.data.enabled ? `${s.data.provider} · ${s.data.model}` : t('settings.aiNone')) : '…'} />
        <div className="lrow">
          <span className="lrow-m"><span className="lrow-t">{t('settings.aiConsent')}</span><span className="lrow-s">{t('settings.aiConsentHint')}</span></span>
          <Switch checked={user.settings.aiPhotoConsent} onChange={(v) => patch({ settings: { aiPhotoConsent: v } })} label={t('settings.aiConsent')} />
        </div>
        <div className="lrow">
          <span className="lrow-m"><span className="lrow-t">{t('settings.retention')}</span></span>
          <select className="field on2 !py-1.5 !w-auto" value={user.settings.photoRetentionDays} onChange={(e) => patch({ settings: { photoRetentionDays: Number(e.target.value) } })} aria-label={t('settings.retention')}>
            {[0, 1, 7, 30].map((d) => <option key={d} value={d}>{t(`settings.retention.${d}` as MessageKey)}</option>)}
          </select>
        </div>
      </div>
      <div className="sect-f">{s.data?.thirdParty ? t('photo.thirdParty', { provider: s.data.provider, model: s.data.model ?? '' }) : user.settings.photoRetentionDays ? t('photo.retention.days', { n: user.settings.photoRetentionDays }) : t('photo.retention.none')}</div>
    </section>
  )
}

function DataSection() {
  const { t, fmt } = useApp()
  const router = useRouter()
  const sessions = useApi<{ sessions: { current: boolean; lastSeenAt: string; userAgent: string | null }[] }>('/api/v1/me/sessions')
  const tokens = useApi<{ items: { id: string; name: string; hint: string; createdAt: string; lastUsedAt: string | null }[] }>('/api/v1/me/tokens')
  const [pwOpen, setPwOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [tokOpen, setTokOpen] = useState(false)
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [delPw, setDelPw] = useState('')
  const [tokName, setTokName] = useState('openGym')
  const [newToken, setNewToken] = useState<string | null>(null)

  return (
    <>
      <Section title={t('settings.data')}>
        <Row icon="download" tint="var(--blue)" title={t('settings.export')} href="/api/v1/me/export" />
        <Row icon="key" tint="var(--grey)" title={t('settings.password')} chevron onClick={() => setPwOpen(true)} />
      </Section>

      <Section title={t('settings.sessions')}>
        {sessions.data?.sessions.map((s, i) => (
          <Row key={i} title={deviceName(s.userAgent)} subtitle={`${fmt.date(s.lastSeenAt.slice(0, 10))}${s.current ? ` · ${t('settings.current')}` : ''}`} />
        ))}
        <Row title={t('settings.signOutOthers')} onClick={async () => { await api('/api/v1/me/sessions', { method: 'DELETE' }); invalidate('/api/v1/me/sessions'); toast(t('common.saved')) }} />
      </Section>

      <Section title={t('settings.tokens')} footer={t('settings.tokensHint')}>
        {tokens.data?.items.map((k) => (
          <div key={k.id} className="lrow">
            <span className="lrow-m"><span className="lrow-t">{k.name}</span><span className="lrow-s">…{k.hint} · {fmt.date(k.createdAt.slice(0, 10))}</span></span>
            <button className="btn danger xs" onClick={async () => { await api(`/api/v1/me/tokens/${k.id}`, { method: 'DELETE' }); invalidate('/api/v1/me/tokens') }}>{t('settings.revoke')}</button>
          </div>
        ))}
        <Row icon="plus" tint="var(--acc)" title={t('settings.newToken')} onClick={() => { setNewToken(null); setTokOpen(true) }} />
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
