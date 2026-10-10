'use client'
// Choose an amount for a food, see the nutrition for exactly that amount, and log it.
// Used for new entries, editing entries, recipes and barcode results.
import { useMemo, useState, type ReactNode } from 'react'
import { nutrientsFor, type NutritionBasis } from '@/lib/nutrients/calc'
import { CORE_CODES, type NutrientCode } from '@/lib/nutrients/registry'
import { ConversionError } from '@/lib/nutrients/units'
import type { MessageKey } from '@/i18n'
import type { Entry, Food } from '@/lib/client/types'
import { api, invalidate } from '@/lib/client/api'
import { useApp } from './AppProvider'
import Icon from './Icon'
import { NutrientRows } from './NutrientRows'
import { DatePill, NumberInput, Sheet, Switch, toast } from './ui'
import { relDay } from '@/lib/client/format'
import { defaultAmount, unitOptions } from './units'

export interface SheetFood {
  foodId: string | null
  recipeId?: string | null
  name: string
  brand: string | null
  source: string
  basis: NutritionBasis
  license: string | null
  attribution: string | null
  sourceUrl?: string | null
  imageUrl?: string | null
  imageLicense?: string | null
  qualityFlags?: string[]
  status?: string
  completeness?: number
  ingredientsText?: string | null
}

export function sheetFoodFromFood(f: Food): SheetFood {
  return {
    foodId: f.id,
    name: f.name,
    brand: f.brand,
    source: f.source,
    basis: {
      basisUnit: f.basisUnit,
      nutrients: f.nutrients,
      flags: f.nutrientFlags,
      density: f.density,
      servings: f.servings,
      defaultServingId: f.defaultServingId,
      packageQuantity: f.packageQuantity && f.packageUnit ? { quantity: f.packageQuantity, unit: f.packageUnit } : null,
    },
    license: f.license,
    attribution: f.attribution,
    sourceUrl: f.sourceUrl,
    imageUrl: f.imageUrl,
    imageLicense: f.imageLicense,
    qualityFlags: f.qualityFlags,
    status: f.status,
    completeness: f.completeness,
    ingredientsText: f.ingredientsText,
  }
}

export function sheetFoodFromEntry(e: Entry): SheetFood {
  const s = e.snapshot
  return {
    foodId: e.foodId,
    recipeId: e.recipeId,
    name: e.name,
    brand: e.brand,
    source: s.source,
    basis: { basisUnit: s.basisUnit, nutrients: s.nutrients, flags: s.flags, density: s.density, servings: s.servings, defaultServingId: s.defaultServingId, packageQuantity: s.packageQuantity },
    license: s.license,
    attribution: s.attribution,
  }
}

export interface FoodSheetProps {
  open: boolean
  onClose: () => void
  food: SheetFood | null
  date: string
  meal: string
  /** add (default) creates an entry; edit updates `entry` */
  entry?: Entry
  sourceKind?: string
  favourite?: boolean
  onLogged?: () => void
  footer?: ReactNode
}

export function FoodSheet(props: FoodSheetProps) {
  const { open, onClose, food, entry, date, meal } = props
  return (
    <Sheet open={open} onClose={onClose}>
      {food && <FoodForm key={`${entry?.id ?? ''}|${food.foodId ?? food.recipeId ?? food.name}|${date}|${meal}`} {...props} food={food} />}
    </Sheet>
  )
}

function FoodForm({ onClose, food, date, meal, entry, sourceKind = 'search', favourite, onLogged, footer }: FoodSheetProps & { food: SheetFood }) {
  const { t, fmt, user } = useApp()
  const imperial = user.unitSystem === 'imperial'
  const initial = entry ? { amount: entry.amount, unit: entry.unit } : defaultAmount(food.basis, imperial)
  const [amount, setAmount] = useState<number | null>(initial.amount)
  const [unit, setUnit] = useState(initial.unit)
  const [mealSlot, setMealSlot] = useState(entry?.mealSlot ?? meal)
  const [day, setDay] = useState(entry?.date ?? date)
  const [estimated, setEstimated] = useState(entry?.estimated ?? false)
  const [fav, setFav] = useState(!!favourite)
  const [busy, setBusy] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const units = useMemo(() => unitOptions(food.basis, t, imperial), [food, t, imperial])
  const result = useMemo(() => {
    if (!amount) return null
    try {
      return { ok: true as const, r: nutrientsFor(food.basis, { amount, unit }) }
    } catch (e) {
      return { ok: false as const, message: e instanceof ConversionError ? e.message : String(e) }
    }
  }, [food, amount, unit])

  const noData = Object.keys(food.basis.nutrients).length === 0
  const basisLabel = food.basis.basisUnit === 'g' ? t('common.per100g') : food.basis.basisUnit === 'ml' ? t('common.per100ml') : t('common.perServing')

  async function submit() {
    if (!amount || !result?.ok) return
    setBusy(true)
    try {
      if (entry) {
        await api(`/api/v1/diary/entries/${entry.id}`, { method: 'PATCH', body: { amount, unit, mealSlot, date: day, estimated } })
      } else {
        await api('/api/v1/diary/entries', {
          body: {
            date: day,
            mealSlot,
            amount,
            unit,
            sourceKind,
            estimated,
            ...(food.recipeId ? { recipeId: food.recipeId } : food.foodId ? { foodId: food.foodId } : { snapshot: { name: food.name, brand: food.brand, source: food.source, basisUnit: food.basis.basisUnit, nutrients: food.basis.nutrients, servings: food.basis.servings, defaultServingId: food.basis.defaultServingId, license: food.license, attribution: food.attribution } }),
          },
        })
      }
      invalidate('/api/v1/diary/', '/api/v1/foods/recent', '/api/v1/analytics/')
      toast(entry ? t('common.saved') : t('add.logged', { name: food.name }))
      onLogged?.()
      onClose()
    } catch (e) {
      toast((e as Error).message, true)
    } finally {
      setBusy(false)
    }
  }

  async function toggleFav() {
    if (!food.foodId) return
    const next = !fav
    setFav(next)
    try {
      await api(`/api/v1/favourites/${food.foodId}`, { method: next ? 'PUT' : 'DELETE' })
      invalidate('/api/v1/favourites')
    } catch {
      setFav(!next)
    }
  }

  const codes: NutrientCode[] | undefined = showAll ? undefined : CORE_CODES

  return (
    <>
      <div className="flex items-start gap-3 mb-4">
        {food.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={food.imageUrl} alt="" width={56} height={56} className="rounded-[10px] object-cover bg-surface-2 flex-none" style={{ width: 56, height: 56 }} loading="lazy" referrerPolicy="no-referrer" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="!mb-1 leading-tight">{food.name}</h3>
          <div className="small muted">
            {[food.brand, t(`source.${food.source}` as MessageKey) ?? food.source].filter(Boolean).join(' · ')}
          </div>
        </div>
        {food.foodId && (
          <button className="iconbtn" onClick={toggleFav} aria-pressed={fav} aria-label={fav ? t('food.unfavourite') : t('food.favourite')}>
            <Icon name={fav ? 'starFill' : 'star'} className={fav ? 'text-acc' : ''} />
          </button>
        )}
      </div>

      {food.status === 'pending' && <div className="banner info"><Icon name="info" /><span>{t('food.pending')}</span></div>}
      {noData && <div className="banner"><Icon name="warning" /><span>{t('food.noNutrition')}</span></div>}
      {food.qualityFlags?.includes('energy_inconsistent') && <div className="banner"><Icon name="warning" /><span>{t('food.energyInconsistent')}</span></div>}

      <div className="flex gap-2 mb-3">
        <div style={{ flex: '0 0 38%' }}>
          <label className="lbl" htmlFor="fs-amount">{t('food.amount')}</label>
          <NumberInput id="fs-amount" value={amount} onChange={setAmount} className="field on2" />
        </div>
        <div className="flex-1 min-w-0">
          <label className="lbl" htmlFor="fs-unit">{t('food.unit')}</label>
          <select id="fs-unit" className="field on2" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {units.map((u) => (
              <option key={u.value} value={u.value}>{u.label}</option>
            ))}
            {!units.some((u) => u.value === unit) && <option value={unit}>{unit}</option>}
          </select>
        </div>
      </div>
      <div className="flex gap-2 mb-3">
        <div className="flex-1">
          <label className="lbl" htmlFor="fs-meal">{t('food.meal')}</label>
          <select id="fs-meal" className="field on2" value={mealSlot} onChange={(e) => setMealSlot(e.target.value)}>
            {user.settings.mealSlots.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <span className="lbl">{t('food.date')}</span>
          <span className="date-field"><DatePill value={day} onChange={setDay} label={t('food.date')} format={(d) => relDay(d, t, fmt.date)} /></span>
        </div>
      </div>
      <div className="flex items-center justify-between py-2 mb-2">
        <span className="text-[15px]">{t('food.markEstimated')}</span>
        <Switch checked={estimated} onChange={setEstimated} label={t('food.markEstimated')} />
      </div>

      <div className="card !bg-surface" style={{ marginBottom: 12 }}>
        <h2 className="flex justify-between">
          <span>{t('food.nutrition')} · {t('food.forAmount')}{result?.ok && result.r.equivalent ? ` (${fmt.grams(result.r.equivalent.quantity, result.r.equivalent.unit)})` : ''}</span>
        </h2>
        {result && !result.ok && <p className="small text-danger" role="alert">{result.message}</p>}
        {result?.ok && (
          <>
            <div className="text-[30px] font-semibold tracking-tight num leading-none mb-2">
              {result.r.nutrients.energy !== undefined ? fmt.energy(result.r.nutrients.energy) : <span className="miss text-[17px]">{t('nutrient.energy')}: {t('common.unknown')}</span>}
            </div>
            <NutrientRows nutrients={result.r.nutrients} flags={result.r.flags} codes={codes} />
            <button className="btn plain xs mt-2 !px-0" onClick={() => setShowAll((s) => !s)}>
              {showAll ? t('common.close') : t('common.more')}
            </button>
          </>
        )}
      </div>

      <p className="small dim mb-4">
        {t('food.attribution')}: {food.attribution ?? '-'}
        {food.license ? ` · ${t('common.licence')}: ${food.license}` : ''} · {basisLabel}
        {food.completeness !== undefined ? ` · ${t('food.completeness', { pct: Math.round(food.completeness * 100) })}` : ''}
        {food.imageUrl && food.imageLicense ? ` · ${t('food.imageBy', { licence: food.imageLicense })}` : ''}
        {food.sourceUrl && (
          <>
            {' · '}
            <a href={food.sourceUrl} target="_blank" rel="noreferrer noopener">{t('common.source')}</a>
          </>
        )}
      </p>

      <button className="btn primary" onClick={submit} disabled={busy || !amount || !result?.ok}>
        {busy ? t('common.loading') : entry ? t('food.update') : t('food.log')}
      </button>
      {footer}
    </>
  )
}
