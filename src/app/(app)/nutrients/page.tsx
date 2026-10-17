'use client'
// Vitamins and minerals: your average over a week or a month against the reference for someone of
// your sex and age. Where most of your food does not say, we say "not enough data", not "low".
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useState } from 'react'
import { useApp } from '@/components/AppProvider'
import Icon from '@/components/Icon'
import { Bar, ErrorBox, Header, Section, Segmented, Skeleton } from '@/components/ui'
import { useApi } from '@/lib/client/api'
import { addDays, goBack, localISO } from '@/lib/client/format'
import type { MessageKey } from '@/i18n'
import type { NutrientCode } from '@/lib/nutrients/registry'

type Status = 'low' | 'close' | 'good' | 'high' | 'unknown'
interface Item {
  code: NutrientCode
  unit: string
  avg: number
  avgFood: number
  avgSupp: number
  reference: number
  ul: number | null
  limit: boolean
  pct: number
  coverage: number
  status: Status
  sources: { name: string; share: number }[]
}

const ORDER: Status[] = ['low', 'high', 'close', 'good', 'unknown']
const COLOR: Record<Status, string> = { low: 'var(--orange)', close: 'var(--yellow)', good: 'var(--green)', high: 'var(--red)', unknown: 'var(--grey)' }

export default function NutrientsPage() {
  const { t, fmt } = useApp()
  const router = useRouter()
  const [range, setRange] = useState<'7' | '30'>('7')
  // today is not over yet, so the average stops at yesterday
  const to = addDays(localISO(), -1)
  const from = addDays(to, -(Number(range) - 1))
  const r = useApi<{ days: number; items: Item[] }>(`/api/v1/analytics/nutrients?from=${from}&to=${to}`)
  const [open, setOpen] = useState<string | null>(null)
  const groups = ORDER.map((s) => ({ s, items: (r.data?.items ?? []).filter((i) => i.status === s) })).filter((g) => g.items.length)
  const amount = (v: number, unit: string) => `${fmt.num(v, v < 10 ? 1 : 0)} ${unit === 'µg' ? 'µg' : unit}`

  return (
    <>
      <Header title={t('nutr.title')} back={{ label: t('tab.insights'), onClick: () => goBack(router, '/stats') }} />
      <div className="seg-range mb-3">
        <Segmented value={range} onChange={setRange} options={[{ value: '7', label: t('nutr.week') }, { value: '30', label: t('nutr.month') }]} />
      </div>
      {r.error && <ErrorBox error={r.error} onRetry={r.reload} t={t} />}
      {!r.data && !r.error && <><Skeleton h={80} /><Skeleton h={200} /></>}
      {r.data && r.data.days === 0 && <p className="muted small px-1">{t('nutr.noDays')}</p>}
      {r.data && r.data.days > 0 && (
        <>
          <p className="small muted px-1 mb-3">{t('nutr.intro', { n: r.data.days })}</p>
          {groups.map((g) => (
            <Section key={g.s} title={t(`nutr.status.${g.s}` as MessageKey)} footer={g.s === 'unknown' ? t('nutr.unknownFoot') : undefined}>
              {g.items.map((i) => (
                <Fragment key={i.code}>
                <button className="lrow tap nutr-row" aria-expanded={open === i.code} onClick={() => setOpen(open === i.code ? null : i.code)}>
                  <span className="lrow-m">
                    <span className="lrow-t">{t(`nutrient.${i.code}` as MessageKey)}</span>
                    {g.s !== 'unknown' ? (
                      <Bar value={i.avg} max={i.status === 'good' ? Math.max(i.reference, i.avg) : i.reference} color={COLOR[i.status]} label={t(`nutrient.${i.code}` as MessageKey)} />
                    ) : (
                      <span className="lrow-s">{t('nutr.coverage', { pct: Math.round(i.coverage * 100) })}</span>
                    )}
                    {open === i.code && (
                      <span className="lrow-s nutr-more">
                        {i.limit ? t('nutr.limit', { ref: amount(i.reference, i.unit) }) : t('nutr.ref', { ref: amount(i.reference, i.unit) })}
                        {i.ul !== null && ` · ${t('nutr.ul', { ul: amount(i.ul, i.unit) })}`}
                        {i.avgSupp > 0 && ` · ${t('nutr.fromSupp', { v: amount(i.avgSupp, i.unit) })}`}
                        {i.sources.length > 0 && <><br />{t('nutr.sources')}: {i.sources.map((s) => `${s.name} ${Math.round(s.share * 100)} %`).join(', ')}</>}
                      </span>
                    )}
                  </span>
                  <span className="lrow-v num">
                    {amount(i.avg, i.unit)}
                    <span className="block small dim">{g.s === 'unknown' ? '' : `${i.pct} %`}</span>
                  </span>
                </button>
                {open === i.code && !i.limit && (g.s === 'low' || g.s === 'close' || g.s === 'unknown') && (
                  <Link href={`/nutrients/${i.code}`} className="lrow tap text-acc">
                    <span className="lrow-m"><span className="lrow-t">{t('nutr.findSources', { name: t(`nutrient.${i.code}` as MessageKey) })}</span></span>
                    <span className="lrow-c"><Icon name="chevronRight" /></span>
                  </Link>
                )}
                </Fragment>
              ))}
            </Section>
          ))}
          <p className="small dim px-1 mt-2"><Icon name="info" /> {t('nutr.disclaimer')}</p>
        </>
      )}
    </>
  )
}
