'use client'
import Link from 'next/link'
// History from logged data only. Averages count logged days; incomplete days are marked.
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useApp } from '@/components/AppProvider'
import { BarChart, DataTable, LineChart } from '@/components/charts'
import Icon from '@/components/Icon'
import { DatePill, Empty, ErrorBox, Header, NumberInput, Segmented, Skeleton, toast } from '@/components/ui'
import { api, invalidate, useApi } from '@/lib/client/api'
import { addDays, localISO, relDay } from '@/lib/client/format'
import { lbToKg } from '@/lib/nutrients/units'
import type { NutrientCode, NutrientMap } from '@/lib/nutrients/registry'
import type { MessageKey } from '@/i18n'

interface DayRow {
  date: string
  logged: boolean
  entries: number
  meals: number
  food: NutrientMap
  supplements: NutrientMap
  partial: string[]
  incomplete: boolean
  targets: Record<string, number> | null
}
interface Avg {
  period: string
  days: number
  loggedDays: number
  incompleteDays: number
  average: NutrientMap
}
interface History {
  days: DayRow[]
  weeks: Avg[]
  months: Avg[]
  consistency: { days: number; loggedDays: number; share: number; averageMealsPerLoggedDay: number; currentStreak: number; incompleteDays: number }
  supplements: { name: string; unit: string; byDate: Record<string, number> }[]
  bodyWeights: { date: string; weightKg: number }[]
}

const RANGES = ['7', '30', '90', '365'] as const
const MICROS: NutrientCode[] = ['fibre', 'sugars', 'sodium', 'potassium', 'calcium', 'magnesium', 'iron', 'zinc', 'vitamin_c', 'vitamin_d', 'vitamin_b12', 'caffeine', 'saturated_fat']

export default function InsightsPage() {
  const { t, fmt, user } = useApp()
  const router = useRouter()
  const [range, setRange] = useState<(typeof RANGES)[number]>('30')
  const to = localISO()
  const from = addDays(to, -(Number(range) - 1))
  const h = useApi<History>(`/api/v1/analytics/history?from=${from}&to=${to}`)
  const [micro, setMicro] = useState<NutrientCode>('fibre')
  const [supp, setSupp] = useState(0)
  const [w, setW] = useState<number | null>(null)
  const [wDate, setWDate] = useState(to)

  const short = (d: string) => fmt.date(d, { day: 'numeric', month: 'short' })
  const data = h.data

  async function logWeight() {
    if (!w) return
    try {
      await api('/api/v1/body-weights', { body: { date: wDate, weightKg: user.unitSystem === 'imperial' ? lbToKg(w) : w } })
      invalidate('/api/v1/analytics/', '/api/v1/body-weights')
      setW(null)
      toast(t('common.saved'))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }

  const macroSeries = data
    ? (['protein', 'carbohydrate', 'fat'] as const).map((c, i) => ({
        name: t(`nutrient.${c}` as MessageKey),
        color: ['var(--protein)', 'var(--carbs)', 'var(--fat)'][i],
        points: data.days.map((d) => ({ date: d.date, value: d.logged ? (d.food[c] ?? null) : null })),
      }))
    : []
  const avgs = data ? (Number(range) > 90 ? data.months : data.weeks) : []
  const nothing = data && data.consistency.loggedDays === 0 && data.bodyWeights.length === 0

  return (
    <>
      <Header title={t('insights.title')} />
      <div className="mb-4">
        <Segmented value={range} onChange={setRange} label={t('insights.period')} options={RANGES.map((r) => ({ value: r, label: t(`insights.range.${r}` as MessageKey) }))} />
      </div>
      {h.error && <ErrorBox error={h.error} onRetry={h.reload} t={t} />}
      {!data && !h.error && <><Skeleton h={90} /><Skeleton h={220} /><Skeleton h={220} /></>}
      {nothing && <Empty icon="chartLine" title={t('insights.empty')}>{t('insights.emptyHint')}</Empty>}

      {data && !nothing && (
        <>
          <section className="card" aria-labelledby="cons-h">
            <h2 id="cons-h">{t('insights.consistency')}</h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div><div className="text-[24px] font-semibold num">{Math.round(data.consistency.share * 100)}%</div><div className="small muted">{t('insights.loggedDays', { n: data.consistency.loggedDays, total: data.consistency.days })}</div></div>
              <div><div className="text-[24px] font-semibold num">{data.consistency.currentStreak}</div><div className="small muted">{t('insights.streak', { n: data.consistency.currentStreak }).split(':')[0]}</div></div>
              <div><div className="text-[24px] font-semibold num">{fmt.num(data.consistency.averageMealsPerLoggedDay, 1)}</div><div className="small muted">{t('insights.mealsPerDay', { n: '' }).trim()}</div></div>
            </div>
            {data.consistency.incompleteDays > 0 && <p className="small miss mt-3">{t('insights.incompleteDays', { n: data.consistency.incompleteDays })}</p>}
          </section>

          <section className="card" aria-labelledby="cal-h">
            <h2 id="cal-h" className="flex justify-between"><span>{t('insights.calories')} ({fmt.energyUnit})</span><span className="small"><i className="inline-block w-4 border-t-2 border-dashed border-label-2 align-middle me-1" />{t('insights.target')}</span></h2>
            <BarChart
              data={data.days.map((d) => ({ date: d.date, value: d.logged ? (d.food.energy !== undefined ? fmt.energyValue(d.food.energy) : null) : null, target: d.targets?.energy ? fmt.energyValue(d.targets.energy) : null, incomplete: d.incomplete }))}
              formatValue={(v) => fmt.num(Math.round(v), 0)}
              formatDate={short}
              label={t('insights.calories')}
              targetLabel={t('insights.target')}
              onSelect={(d) => router.push(d === to ? '/' : `/?date=${d}`)}
            />
            <p className="small muted mt-2"><span className="miss">●</span> {t('insights.avgNote')}</p>
            <DataTable
              summary={t('insights.table')}
              caption={t('insights.calories')}
              columns={[t('common.date'), fmt.energyUnit, t('insights.target')]}
              rows={data.days.filter((d) => d.logged).map((d) => [fmt.date(d.date), (d.food.energy !== undefined ? fmt.energyNum(d.food.energy) : '?') + (d.incomplete ? ` (${t('insights.incomplete')})` : ''), d.targets?.energy ? fmt.energyNum(d.targets.energy) : '–'])}
            />
          </section>

          <section className="card" aria-labelledby="mac-h">
            <h2 id="mac-h">{t('insights.macros')} (g)</h2>
            <LineChart series={macroSeries} formatValue={(v) => fmt.num(Math.round(v), 0)} formatDate={short} label={t('insights.macros')} />
            <DataTable
              summary={t('insights.table')}
              caption={t('insights.macros')}
              columns={[t('common.date'), t('nutrient.protein'), t('nutrient.carbohydrate'), t('nutrient.fat')]}
              rows={data.days.filter((d) => d.logged).map((d) => [fmt.date(d.date), ...(['protein', 'carbohydrate', 'fat'] as const).map((c) => (d.food[c] !== undefined ? fmt.num(d.food[c]!, 0) : '?'))])}
            />
          </section>

          <section className="card" aria-labelledby="avg-h">
            <h2 id="avg-h">{Number(range) > 90 ? t('insights.monthly') : t('insights.weekly')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-[14px] num">
                <thead><tr className="muted"><th className="text-start font-normal py-1">{t('insights.period')}</th><th className="text-end font-normal">{fmt.energyUnit}</th><th className="text-end font-normal">P</th><th className="text-end font-normal">C</th><th className="text-end font-normal">F</th><th className="text-end font-normal">{t('insights.days')}</th></tr></thead>
                <tbody>
                  {avgs.filter((a) => a.loggedDays > 0).map((a) => (
                    <tr key={a.period} className="hair">
                      <td className="py-1.5">{a.period}</td>
                      <td className="text-end">{a.average.energy !== undefined ? fmt.energyNum(a.average.energy) : '?'}</td>
                      <td className="text-end">{a.average.protein !== undefined ? fmt.num(a.average.protein, 0) : '?'}</td>
                      <td className="text-end">{a.average.carbohydrate !== undefined ? fmt.num(a.average.carbohydrate, 0) : '?'}</td>
                      <td className="text-end">{a.average.fat !== undefined ? fmt.num(a.average.fat, 0) : '?'}</td>
                      <td className="text-end muted">{a.loggedDays}/{a.days}{a.incompleteDays ? <span className="miss"> ●</span> : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted mt-2">{t('insights.avgNote')}</p>
          </section>

          <section className="card" aria-labelledby="mic-h">
            <h2 id="mic-h" className="flex justify-between items-center gap-2">
              <span>{t('insights.micros')}</span>
              <select className="field on2 !py-1 !w-auto text-[14px] max-w-[60%] min-w-0" value={micro} onChange={(e) => setMicro(e.target.value as NutrientCode)} aria-label={t('insights.chooseNutrient')}>
                {MICROS.map((c) => <option key={c} value={c}>{t(`nutrient.${c}` as MessageKey)}</option>)}
              </select>
            </h2>
            <BarChart
              data={data.days.map((d) => {
                const f = d.food[micro]
                const s = d.supplements[micro]
                const v = f === undefined && s === undefined ? null : (f ?? 0) + (s ?? 0)
                return { date: d.date, value: d.logged || s !== undefined ? v : null, incomplete: d.partial.includes(micro) }
              })}
              color="var(--protein)"
              formatValue={(v) => fmt.nutrient(micro, v)}
              formatDate={short}
              label={t(`nutrient.${micro}` as MessageKey)}
              targetLabel={t('insights.target')}
            />
            <p className="small muted mt-2">{t('insights.combined')} · <span className="miss">●</span> {t('dash.legend.missing')}</p>
          </section>

          {data.supplements.length > 0 && (
            <section className="card" aria-labelledby="sup-h">
              <h2 id="sup-h" className="flex justify-between items-center gap-2">
                <span>{t('insights.supplements')}</span>
                <select className="field on2 !py-1 !w-auto text-[14px] max-w-[55%]" value={supp} onChange={(e) => setSupp(Number(e.target.value))} aria-label={t('supp.ingredientName')}>
                  {data.supplements.map((s, i) => <option key={i} value={i}>{s.name} ({s.unit})</option>)}
                </select>
              </h2>
              {data.supplements[supp] && (
                <BarChart
                  data={data.days.map((d) => ({ date: d.date, value: data.supplements[supp].byDate[d.date] ?? null }))}
                  color="var(--fat)"
                  formatValue={(v) => `${fmt.num(v)} ${data.supplements[supp].unit}`}
                  formatDate={short}
                  label={data.supplements[supp].name}
                  targetLabel={t('insights.target')}
                />
              )}
            </section>
          )}
        </>
      )}

      {data && (
        <section className="card" aria-labelledby="w-h">
          <h2 id="w-h">{t('insights.weight')} ({fmt.weightUnit})</h2>
          {data.bodyWeights.length > 0 ? (
            <LineChart
              series={[{ name: t('insights.weight'), color: 'var(--protein)', points: data.days.map((d) => ({ date: d.date, value: (() => { const x = data.bodyWeights.find((b) => b.date === d.date); return x ? fmt.weightValue(x.weightKg) : null })() })) }]}
              formatValue={(v) => fmt.num(v, 1)}
              formatDate={short}
              label={t('insights.weight')}
              minZero={false}
              connectGaps
            />
          ) : (
            <p className="small muted mb-2">{t('insights.noWeight')}</p>
          )}
          <div className="flex gap-2 mt-3">
            <span className="date-field flex-1"><DatePill value={wDate} onChange={setWDate} label={t('common.date')} max={localISO()} format={(d) => relDay(d, t, fmt.date)} /></span>
            <NumberInput className="field on2" value={w} onChange={setW} placeholder={fmt.weightUnit} ariaLabel={t('insights.weight')} />
            <button className="btn tinted sm" onClick={logWeight} disabled={!w} aria-label={t('insights.logWeight')}><Icon name="plus" /></button>
          </div>
          <OpenGymHint />
        </section>
      )}
    </>
  )
}

function OpenGymHint() {
  const { t } = useApp()
  const st = useApi<{ linked: boolean; remoteName?: string | null }>('/api/v1/integration/opengym')
  if (!st.data) return null
  return (
    <Link href="/settings/data#opengym" className="small mt-3 flex items-center gap-1.5 text-acc">
      <Icon name={st.data.linked ? 'checkCircle' : 'repeat'} />
      {st.data.linked ? t('og.fromOpenGym') : t('og.connectHint')}
    </Link>
  )
}
