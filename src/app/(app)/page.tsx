'use client'
// Today: energy and macros against the user's own targets, the meal timeline, quick actions
// and today's supplements. Tracked, estimated and missing values are always told apart.
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { useApp } from '@/components/AppProvider'
import { FoodSheet, sheetFoodFromEntry } from '@/components/FoodSheet'
import Icon from '@/components/Icon'
import { Ring } from '@/components/Ring'
import { Bar, Empty, ErrorBox, Segmented, Sheet, Skeleton, toast } from '@/components/ui'
import { api, invalidate, useApi } from '@/lib/client/api'
import { addDays, localISO } from '@/lib/client/format'
import type { Day, Entry, StackItem, Targets, Totals } from '@/lib/client/types'
import type { MessageKey } from '@/i18n'
import type { NutrientCode } from '@/lib/nutrients/registry'

export default function TodayPage() {
  const { t, fmt, user } = useApp()
  const params = useSearchParams()
  const router = useRouter()
  const today = localISO()
  const date = params.get('date') ?? today
  const day = useApi<Day>(`/api/v1/diary/${date}`)
  const targets = useApi<{ current: Targets | null }>(`/api/v1/me/targets?date=${date}`)
  const stack = useApi<{ items: StackItem[] }>(`/api/v1/stack?date=${date}`)
  const [scope, setScope] = useState<'combined' | 'food'>('combined')
  const [editing, setEditing] = useState<Entry | null>(null)
  const [mealMenu, setMealMenu] = useState<string | null>(null)

  const setDate = (d: string) => router.replace(d === today ? '/' : `/?date=${d}`)
  const label = date === today ? t('common.today') : date === addDays(today, -1) ? t('common.yesterday') : date === addDays(today, 1) ? t('common.tomorrow') : fmt.date(date)
  const tg = targets.data?.current ?? null
  const totals: Totals | undefined = day.data ? (scope === 'combined' ? day.data.totals.combined : day.data.totals.food) : undefined
  const hasSupplements = !!day.data && day.data.totals.supplements.count > 0

  async function copyFrom(fromDate: string, fromMeal?: string, toMeal?: string) {
    try {
      const r = await api<{ entries: unknown[] }>('/api/v1/diary/copy', { body: { fromDate, toDate: date, fromMeal, toMeal } })
      invalidate('/api/v1/diary/', '/api/v1/analytics/')
      toast(t('meal.copied', { n: r.entries.length }))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }

  return (
    <>
      <header className="hdr">
        <div>
          <h1>{label}</h1>
          <div className="sub">{date === today || date === addDays(today, -1) ? fmt.date(date, { weekday: 'long', day: 'numeric', month: 'long' }) : user.displayName}</div>
        </div>
        <div className="flex gap-2">
          <button className="iconbtn" onClick={() => setDate(addDays(date, -1))} aria-label={t('common.yesterday')}>
            <Icon name="chevronLeft" />
          </button>
          <button className="iconbtn" onClick={() => setDate(addDays(date, 1))} aria-label={t('common.tomorrow')}>
            <Icon name="chevronRight" />
          </button>
        </div>
      </header>

      {day.error && <ErrorBox error={day.error} onRetry={day.reload} t={t} />}

      {/* energy */}
      <section className="card" aria-labelledby="energy-h">
        <h2 id="energy-h" className="flex justify-between items-center">
          <span>{t('nutrient.energy')}</span>
          {hasSupplements && (
            <span style={{ width: 200 }}>
              <Segmented
                value={scope}
                onChange={setScope}
                options={[
                  { value: 'combined', label: <span className="text-[12px]">+ {t('tab.supplements')}</span> },
                  { value: 'food', label: <span className="text-[12px]">{t('dash.foodOnly')}</span> },
                ]}
              />
            </span>
          )}
        </h2>
        {!totals ? (
          <Skeleton h={148} />
        ) : (
          <EnergyBlock totals={totals} goal={tg?.energy} />
        )}
      </section>

      {/* macros */}
      <section className="card" aria-labelledby="macro-h">
        <h2 id="macro-h">{t('dash.macros')}</h2>
        {!totals ? <Skeleton h={90} /> : <MacroBlock totals={totals} targets={tg} />}
        {!tg && (
          <Link href="/settings#targets" className="btn tinted sm mt-3">
            <Icon name="target" /> {t('dash.setGoals')}
          </Link>
        )}
      </section>

      {/* quick actions */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {[
          { icon: 'magnifier', label: t('dash.quick.food'), href: `/add?date=${date}` },
          { icon: 'barcode', label: t('dash.quick.scan'), href: `/scan?date=${date}` },
          { icon: 'camera', label: t('dash.quick.photo'), href: `/photo?date=${date}` },
          { icon: 'pill', label: t('dash.quick.supplement'), href: `/supplements?log=1&date=${date}` },
        ].map((a) => (
          <Link key={a.href} href={a.href} className="flex flex-col items-center gap-1.5 rounded-[var(--r-card)] bg-surface py-3 press">
            <span className="text-acc text-[22px]">
              <Icon name={a.icon} />
            </span>
            <span className="text-[12px]">{a.label}</span>
          </Link>
        ))}
      </div>

      {day.data && day.data.possibleDoubleCount.length > 0 && (
        <div className="banner" role="note">
          <Icon name="warning" />
          <span>{t('dash.doubleCount')}</span>
        </div>
      )}

      {/* meals */}
      <div className="sec-t">
        <span>{t('dash.meals')}</span>
        {day.data && day.data.totals.food.count === 0 && (
          <button className="btn plain xs" onClick={() => copyFrom(addDays(date, -1))}>
            <Icon name="repeat" /> {t('meal.repeatYesterday')}
          </button>
        )}
      </div>
      {!day.data && !day.error && (
        <>
          <Skeleton h={70} />
          <Skeleton h={70} />
        </>
      )}
      {day.data?.meals.map((m) => (
        <section key={m.id} className="card !p-0 overflow-hidden" aria-label={m.name}>
          <div className="flex items-center gap-2 px-4 pt-3 pb-2">
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[17px]">{m.name}</div>
              <div className="small muted num">
                {m.entries.length ? (m.subtotal.totals.energy !== undefined ? fmt.energy(m.subtotal.totals.energy) : t('common.unknown')) : t('meal.empty')}
                {m.subtotal.flags.energy === 'partial' && <span className="miss"> · ≥</span>}
                {m.entries.length > 0 && m.subtotal.totals.protein !== undefined && ` · ${fmt.num(m.subtotal.totals.protein, 0)} g ${t('nutrient.protein')}`}
              </div>
            </div>
            <button className="iconbtn" onClick={() => setMealMenu(m.id)} aria-label={t('common.more')}>
              <Icon name="more" />
            </button>
            <Link href={`/add?date=${date}&meal=${m.id}`} className="iconbtn !bg-acc-soft !text-acc" aria-label={t('dash.addTo', { meal: m.name })}>
              <Icon name="plus" />
            </Link>
          </div>
          {m.entries.map((e) => (
            <button key={e.id} className="lrow tap" onClick={() => setEditing(e)}>
              <span className="lrow-m">
                <span className="lrow-t truncate">{e.name}</span>
                <span className="lrow-s truncate">
                  {formatAmount(e, fmt, t)}
                  {e.brand ? ` · ${e.brand}` : ''}
                  {e.estimated && <span className="est"> · {t('food.estimated')}</span>}
                </span>
              </span>
              <span className="lrow-v num">{e.nutrients.energy !== undefined ? fmt.energyNum(e.nutrients.energy) : <span className="miss">?</span>}</span>
            </button>
          ))}
          {m.entries.length === 0 && (
            <div className="px-4 pb-3">
              <button className="chip inline-flex items-center gap-1.5" onClick={() => copyFrom(addDays(date, -1), m.id, m.id)}>
                <Icon name="copy" />
                {t('meal.copyFromYesterday')}
              </button>
            </div>
          )}
        </section>
      ))}
      {day.data && day.data.totals.food.count === 0 && <Empty icon="bowl" title={t('dash.emptyDay')}>{t('dash.emptyDayHint')}</Empty>}

      {/* supplements due */}
      <SupplementsToday items={stack.data?.items} date={date} />

      <p className="small dim mt-4 flex flex-wrap gap-x-4 gap-y-1">
        <span><span className="est">●</span> {t('dash.legend.estimated')}</span>
        <span><span className="miss">≥</span> {t('dash.legend.missing')}</span>
      </p>

      <FoodSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        food={editing ? sheetFoodFromEntry(editing) : null}
        entry={editing ?? undefined}
        date={date}
        meal={editing?.mealSlot ?? 'breakfast'}
        footer={
          editing && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button
                className="btn"
                onClick={async () => {
                  await api(`/api/v1/diary/entries/${editing.id}/duplicate`, { body: {} })
                  invalidate('/api/v1/diary/', '/api/v1/analytics/')
                  setEditing(null)
                  toast(t('common.saved'))
                }}
              >
                <Icon name="copy" /> {t('common.duplicate')}
              </button>
              <button
                className="btn danger"
                onClick={async () => {
                  await api(`/api/v1/diary/entries/${editing.id}`, { method: 'DELETE' })
                  invalidate('/api/v1/diary/', '/api/v1/analytics/')
                  setEditing(null)
                  toast(t('common.deleted'))
                }}
              >
                <Icon name="trash" /> {t('common.delete')}
              </button>
            </div>
          )
        }
      />
      <MealMenu
        mealId={mealMenu}
        day={day.data}
        onClose={() => setMealMenu(null)}
        onCopyYesterday={(id) => copyFrom(addDays(date, -1), id, id)}
      />
    </>
  )
}

function formatAmount(e: Entry, fmt: ReturnType<typeof useApp>['fmt'], t: ReturnType<typeof useApp>['t']): string {
  if (e.snapshot.source === 'custom') return t('source.custom')
  if (e.unit.startsWith('serving')) {
    const s = e.snapshot.servings.find((x) => `serving:${x.id}` === e.unit) ?? e.snapshot.servings.find((x) => x.id === e.snapshot.defaultServingId)
    const what = s ? s.label : 'serving'
    const eq = e.equivalentQuantity && e.equivalentUnit ? ` (${fmt.grams(e.equivalentQuantity, e.equivalentUnit)})` : ''
    return `${fmt.num(e.amount)} × ${what}${eq}`
  }
  if (e.unit === 'g' || e.unit === 'ml') return fmt.grams(e.amount, e.unit)
  return `${fmt.num(e.amount)} ${e.unit.replace('_', ' ')}`
}

function EnergyBlock({ totals, goal }: { totals: Totals; goal?: number }) {
  const { t, fmt } = useApp()
  const eaten = totals.totals.energy ?? 0
  const partial = totals.flags.energy === 'partial'
  const remaining = goal ? goal - eaten : null
  return (
    <div className="flex items-center gap-5">
      <Ring value={eaten} goal={goal} label={`${fmt.energy(eaten)} ${t('dash.consumed')}${goal ? `, ${t('dash.goal')} ${fmt.energy(goal)}` : ''}`}>
        <div className="text-[28px] font-semibold num leading-none tracking-tight">{remaining !== null ? fmt.energyNum(Math.abs(remaining)) : fmt.energyNum(eaten)}</div>
        <div className="small muted mt-1">{remaining !== null ? (remaining >= 0 ? t('dash.remaining') : t('dash.over')) : fmt.energyUnit}</div>
      </Ring>
      <dl className="flex-1 grid gap-2 text-[15px]">
        <div>
          <dt className="small muted">{t('dash.consumed')}</dt>
          <dd className="num font-semibold">
            {partial && <span className="miss">≥ </span>}
            {fmt.energy(eaten)}
            {totals.flags.energy === 'estimated' && <span className="est small"> · {t('food.estimated')}</span>}
          </dd>
          {partial && <dd className="small miss">{t('dash.partial', { value: fmt.energyNum(eaten), n: totals.missing.energy ?? 0 })}</dd>}
        </div>
        <div>
          <dt className="small muted">{t('dash.goal')}</dt>
          <dd className="num">{goal ? fmt.energy(goal) : <span className="muted">{t('dash.noGoal')}</span>}</dd>
        </div>
      </dl>
    </div>
  )
}

function MacroBlock({ totals, targets }: { totals: Totals; targets: Targets | null }) {
  const { t, fmt, user } = useApp()
  const macro = (code: 'protein' | 'carbohydrate' | 'fat', color: string) => {
    // an empty day is a real zero; "unknown" only when entries exist but none states the value
    const v = totals.count === 0 ? 0 : totals.totals[code]
    const goal = targets?.[code]
    const partial = totals.flags[code] === 'partial'
    return (
      <div key={code}>
        <div className="flex justify-between text-[15px] mb-1.5">
          <span>{t(`nutrient.${code}` as MessageKey)}</span>
          <span className="num">
            {v === undefined ? <span className="miss">{t('common.unknown')}</span> : <>{partial && <span className="miss">≥ </span>}{fmt.num(v, 0)}</>}
            <span className="muted">{goal ? ` / ${fmt.num(goal, 0)} g` : ' g'}</span>
          </span>
        </div>
        <Bar value={v ?? 0} max={goal ?? (v ? v : 1)} color={color} label={t(`nutrient.${code}` as MessageKey)} />
      </div>
    )
  }
  const minor: NutrientCode[] = ['fibre', 'sugars', ...(user.settings.showMicronutrients as NutrientCode[])]
  return (
    <>
      <div className="grid gap-3">
        {macro('protein', 'var(--protein)')}
        {macro('carbohydrate', 'var(--carbs)')}
        {macro('fat', 'var(--fat)')}
      </div>
      <details className="mt-3">
        <summary className="small muted cursor-pointer select-none">{t('dash.details')}</summary>
        <dl className="mt-2 text-[15px]">
          {minor.map((c) => {
            const v = totals.count === 0 ? 0 : totals.totals[c]
            const goal = c === 'fibre' || c === 'sugars' || c === 'sodium' ? targets?.[c] : undefined
            return (
              <div key={c} className="flex justify-between py-1.5 hair">
                <dt>{t(`nutrient.${c}` as MessageKey)}</dt>
                <dd className="num">
                  {v === undefined ? (
                    <span className="miss">{t('common.unknown')}</span>
                  ) : (
                    <>
                      {totals.flags[c] === 'partial' && <span className="miss" title={t('dash.legend.missing')}>≥ </span>}
                      {fmt.nutrient(c, v)}
                      {goal ? <span className="muted"> / {fmt.nutrient(c, goal)}</span> : null}
                    </>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
      </details>
    </>
  )
}

function SupplementsToday({ items, date }: { items?: StackItem[]; date: string }) {
  const { t } = useApp()
  if (!items) return null
  const due = items.filter((i) => i.today.doses.length > 0)
  if (!due.length) return null
  const allTaken = due.every((i) => i.today.doses.every((d) => d.taken))
  async function take(i: StackItem, time: string, servings: number) {
    try {
      await api('/api/v1/intakes', { body: { supplementId: i.supplementId, servings, date, scheduledTime: time } })
      invalidate('/api/v1/stack', '/api/v1/diary/', '/api/v1/intakes', '/api/v1/analytics/')
      toast(t('supp.taken'))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  return (
    <>
      <div className="sec-t">
        <span>{t('dash.supplementsToday')}</span>
        <Link href="/supplements" className="text-acc">{t('common.more')}</Link>
      </div>
      <section className="sect-b mb-3">
        {due
          .flatMap((i) => i.today.doses.map((d) => ({ i, d })))
          .sort((a, b) => a.d.time.localeCompare(b.d.time))
          .map(({ i, d }) => (
            <div key={i.id + d.time} className="lrow">
              <span className="lrow-m">
                <span className="lrow-t truncate">{i.supplement.name}</span>
                <span className="lrow-s">{d.time} · {d.servings} × {i.supplement.servingQuantity} {i.supplement.servingUnit}</span>
              </span>
              {d.taken ? (
                <span className="tag acc"><Icon name="check" /> {t('supp.taken')}</span>
              ) : (
                <button className="btn tinted xs" onClick={() => take(i, d.time, d.servings)}>{t('supp.take')}</button>
              )}
            </div>
          ))}
      </section>
      {allTaken && <p className="small muted mb-3">{t('dash.allTaken')}</p>}
    </>
  )
}

function MealMenu({ mealId, day, onClose, onCopyYesterday }: { mealId: string | null; day?: Day; onClose: () => void; onCopyYesterday: (id: string) => void }) {
  const { t } = useApp()
  const [name, setName] = useState('')
  const meal = day?.meals.find((m) => m.id === mealId)
  if (!meal) return null
  async function save() {
    if (!meal || !name.trim()) return
    try {
      await api('/api/v1/saved-meals', { body: { name: name.trim(), entryIds: meal.entries.map((e) => e.id) } })
      invalidate('/api/v1/saved-meals')
      toast(t('common.saved'))
      setName('')
      onClose()
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  return (
    <Sheet open={!!mealId} onClose={onClose} title={meal.name}>
      <button className="btn mb-2" onClick={() => { onCopyYesterday(meal.id); onClose() }}>
        <Icon name="copy" /> {t('meal.copyFromYesterday')}
      </button>
      {meal.entries.length > 0 && (
        <div className="mt-3">
          <label className="lbl" htmlFor="meal-name">{t('meal.saveName')}</label>
          <div className="flex gap-2">
            <input id="meal-name" className="field on2" value={name} onChange={(e) => setName(e.target.value)} placeholder={meal.name} />
            <button className="btn tinted sm" onClick={save} disabled={!name.trim()}>{t('common.save')}</button>
          </div>
          <p className="small muted mt-2">{t('meal.save')} · {t('dash.entries', { n: meal.entries.length })}</p>
        </div>
      )}
    </Sheet>
  )
}
