'use client'
// The "+" sheet is for tracking, not for setting things up: the four ways to log food, the
// supplements still due today (one tap each), the foods eaten recently and today's weight.
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import Icon from './Icon'
import { useApp } from './AppProvider'
import { DrinkSheet, quickWater } from './DrinkSheet'
import { FoodSheet, sheetFoodFromFood, type SheetFood } from './FoodSheet'
import { NumberInput, Sheet, toast } from './ui'
import { api, invalidate, useApi } from '@/lib/client/api'
import { localISO } from '@/lib/client/format'
import type { Food, StackItem } from '@/lib/client/types'

export function defaultMeal(slots: { id: string }[]): string {
  const h = new Date().getHours()
  const ids = slots.map((s) => s.id)
  const pick = h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks'
  return ids.includes(pick) ? pick : (ids[0] ?? 'breakfast')
}

export function AddSheet({ open, onClose, date, meal }: { open: boolean; onClose: () => void; date?: string; meal?: string }) {
  const { t, fmt, user } = useApp()
  const router = useRouter()
  const params = useSearchParams()
  const d = date ?? params.get('date') ?? localISO()
  const m = meal ?? defaultMeal(user.settings.mealSlots)
  const [food, setFood] = useState<SheetFood | null>(null)
  const [weight, setWeight] = useState<number | null>(null)
  const [drink, setDrink] = useState(false)
  const water = async (n: number) => {
    try {
      await quickWater(n, d, t)
      toast(t('drinks.logged', { ml: n, name: t('drinks.kind.water') }))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  const stack = useApi<{ items: StackItem[] }>(open ? `/api/v1/stack?date=${d}` : null)
  const recent = useApi<{ items: Food[] }>(open ? '/api/v1/foods/recent' : null)
  const go = (path: string) => {
    onClose()
    router.push(path)
  }
  const q = `?date=${d}&meal=${m}`
  const items = [
    { icon: 'magnifier', label: t('dash.quick.food'), path: `/add${q}`, tint: 'var(--blue)' },
    { icon: 'barcode', label: t('dash.quick.scan'), path: `/scan${q}`, tint: 'var(--orange)' },
    { icon: 'camera', label: t('dash.quick.photo'), path: `/photo${q}`, tint: 'var(--purple)' },
    { icon: 'pill', label: t('dash.quick.supplement'), path: `/supplements?log=1&date=${d}`, tint: 'var(--green)' },
  ]
  const due = (stack.data?.items ?? []).flatMap((i) => i.today.doses.filter((x) => !x.taken).map((x) => ({ i, x }))).sort((a, b) => a.x.time.localeCompare(b.x.time))

  async function take(i: StackItem, time: string, servings: number) {
    try {
      await api('/api/v1/intakes', { body: { supplementId: i.supplementId, servings, date: d, scheduledTime: time } })
      invalidate('/api/v1/stack', '/api/v1/diary/', '/api/v1/intakes', '/api/v1/analytics/')
      toast(t('supp.taken'))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  async function saveWeight() {
    if (!weight) return
    try {
      await api('/api/v1/body-weights', { body: { date: d, weightKg: user.unitSystem === 'imperial' ? weight / 2.2046226218 : weight } })
      invalidate('/api/v1/analytics/', '/api/v1/body-weights')
      setWeight(null)
      toast(t('common.saved'))
    } catch (e) {
      toast((e as Error).message, true)
    }
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title={t('track.title')}>
        <div className="grid grid-cols-4 gap-2 mb-4">
          {items.map((i) => (
            <button key={i.path} className="flex flex-col items-center gap-2 rounded-[var(--r-card)] bg-surface py-3.5 press" onClick={() => go(i.path)}>
              <span className="qa-i" style={{ '--tint': i.tint } as React.CSSProperties}>
                <Icon name={i.icon} />
              </span>
              <span className="text-[13px]">{i.label}</span>
            </button>
          ))}
        </div>

        {due.length > 0 && (
          <>
            <div className="sec-t !mt-0"><span>{t('track.due')}</span></div>
            <section className="sect-b mb-4">
              {due.slice(0, 4).map(({ i, x }) => (
                <div key={i.id + x.time} className="lrow">
                  <span className="lrow-m">
                    <span className="lrow-t truncate">{i.supplement.name}</span>
                    <span className="lrow-s">{x.time} · {x.servings} × {i.supplement.servingQuantity} {i.supplement.servingUnit}</span>
                  </span>
                  <button className="btn tinted xs" onClick={() => take(i, x.time, x.servings)}>{t('supp.take')}</button>
                </div>
              ))}
            </section>
          </>
        )}

        {recent.data && recent.data.items.length > 0 && (
          <>
            <div className="sec-t !mt-0"><span>{t('track.again')}</span></div>
            <section className="sect-b mb-4">
              {recent.data.items.slice(0, 4).map((f) => (
                <button key={f.id} className="lrow tap" onClick={() => { onClose(); setFood(sheetFoodFromFood(f)) }}>
                  <span className="lrow-m">
                    <span className="lrow-t truncate">{f.name}</span>
                    {f.brand && <span className="lrow-s truncate">{f.brand}</span>}
                  </span>
                  <span className="text-acc text-[20px]"><Icon name="plusCircle" /></span>
                </button>
              ))}
            </section>
          </>
        )}

        <div className="sec-t !mt-0"><span>{t('drinks.title')}</span></div>
        <div className="water-actions mb-4">
          <button className="btn tinted" onClick={() => water(250)}><Icon name="glass" /> 250 ml</button>
          <button className="btn tinted" onClick={() => water(500)}><Icon name="glass" /> 500 ml</button>
          <button className="btn" onClick={() => { onClose(); setDrink(true) }}><Icon name="cup" /> {t('drinks.other')}</button>
        </div>

        <div className="sec-t !mt-0"><span>{t('insights.weight')}</span></div>
        <div className="flex gap-2 mb-2">
          <NumberInput className="field on2" value={weight} onChange={setWeight} placeholder={`${t('track.weightToday')} (${fmt.weightUnit})`} ariaLabel={t('insights.weight')} />
          <button className="btn tinted sm" onClick={saveWeight} disabled={!weight}>{t('common.save')}</button>
        </div>
      </Sheet>
      <FoodSheet open={!!food} onClose={() => setFood(null)} food={food} date={d} meal={m} sourceKind="recent" />
      <DrinkSheet open={drink} onClose={() => setDrink(false)} date={d} />
    </>
  )
}
