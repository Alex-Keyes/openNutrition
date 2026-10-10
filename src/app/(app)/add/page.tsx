'use client'
// Add food: local catalogue search (as you type, local only), explicit online search,
// recent foods, favourites, recipes, saved meals and a quick entry.
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useApp } from '@/components/AppProvider'
import { defaultMeal } from '@/components/AddSheet'
import { FoodRow } from '@/components/FoodRow'
import { FoodSheet, sheetFoodFromFood, type SheetFood } from '@/components/FoodSheet'
import Icon from '@/components/Icon'
import { Empty, ErrorBox, Header, NumberInput, Skeleton, toast } from '@/components/ui'
import { api, ApiError, invalidate, useApi } from '@/lib/client/api'
import { localISO, goBack } from '@/lib/client/format'
import type { Food, Totals } from '@/lib/client/types'
import type { MessageKey } from '@/i18n'

type Tab = 'search' | 'recent' | 'favourites' | 'recipes' | 'meals' | 'quick'

interface RecipeDto {
  id: string
  name: string
  servings: number
  updatedAt: string
  nutrition: { perServing: Food['nutrients']; weightG: number | null; flags: Food['nutrientFlags'] }
}

export default function AddPage() {
  const { t, user } = useApp()
  const params = useSearchParams()
  const router = useRouter()
  const date = params.get('date') ?? localISO()
  const meal = params.get('meal') ?? defaultMeal(user.settings.mealSlots)
  const mealName = user.settings.mealSlots.find((m) => m.id === meal)?.name ?? meal
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'search')
  const [selected, setSelected] = useState<{ food: SheetFood; kind: string } | null>(null)
  const favs = useApi<{ items: Food[] }>('/api/v1/favourites')
  const favIds = new Set(favs.data?.items.map((f) => f.id))

  const tabs: { id: Tab; label: string }[] = [
    { id: 'search', label: t('add.tab.search') },
    { id: 'recent', label: t('add.tab.recent') },
    { id: 'favourites', label: t('add.tab.favourites') },
    { id: 'recipes', label: t('add.tab.recipes') },
    { id: 'meals', label: t('add.tab.meals') },
    { id: 'quick', label: t('add.tab.quick') },
  ]
  const pick = (f: Food, kind: string) => setSelected({ food: sheetFoodFromFood(f), kind })

  return (
    <>
      <Header
        title={t('add.title')}
        sub={`${t('add.to', { meal: mealName })} · ${date === localISO() ? t('common.today') : date}`}
        back={{ label: t('common.back'), onClick: () => goBack(router, '/') }}
        right={
          <div className="flex gap-2">
            <Link className="iconbtn" href={`/scan?date=${date}&meal=${meal}`} aria-label={t('add.scan')}><Icon name="barcode" /></Link>
            <Link className="iconbtn" href={`/photo?date=${date}&meal=${meal}`} aria-label={t('add.photo')}><Icon name="camera" /></Link>
          </div>
        }
      />
      <div className="chips mb-4" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={'chip' + (tab === x.id ? ' on' : '')} onClick={() => setTab(x.id)}>
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'search' && <SearchTab onPick={(f) => pick(f, 'search')} />}
      {tab === 'recent' && <ListTab path="/api/v1/foods/recent" empty={t('add.noRecent')} icon="history" onPick={(f) => pick(f, 'recent')} />}
      {tab === 'favourites' && <ListTab path="/api/v1/favourites" empty={t('add.noFavourites')} icon="star" onPick={(f) => pick(f, 'favourite')} />}
      {tab === 'recipes' && <RecipesTab onPick={(food) => setSelected({ food, kind: 'recipe' })} />}
      {tab === 'meals' && <MealsTab date={date} meal={meal} />}
      {tab === 'quick' && <QuickTab date={date} meal={meal} />}

      <FoodSheet
        open={!!selected}
        onClose={() => setSelected(null)}
        food={selected?.food ?? null}
        date={date}
        meal={meal}
        sourceKind={selected?.kind}
        favourite={selected?.food.foodId ? favIds.has(selected.food.foodId) : false}
      />
    </>
  )
}

function useDebounced<T>(v: T, ms: number): T {
  const [d, setD] = useState(v)
  useEffect(() => {
    const id = setTimeout(() => setD(v), ms)
    return () => clearTimeout(id)
  }, [v, ms])
  return d
}

function SearchTab({ onPick }: { onPick: (f: Food) => void }) {
  const { t } = useApp()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'complete' | 'barcode'>('all')
  const [page, setPage] = useState(1)
  const [online, setOnline] = useState<{ provider: string; items: Food[] } | null>(null)
  const [onlineBusy, setOnlineBusy] = useState(false)
  const [onlineError, setOnlineError] = useState<ApiError | null>(null)
  const dq = useDebounced(q.trim(), 250)
  const filterQs = filter === 'complete' ? '&complete=true' : filter === 'barcode' ? '&hasBarcode=true' : ''
  const res = useApi<{ items: Food[]; hasMore: boolean }>(dq.length >= 2 ? `/api/v1/foods?q=${encodeURIComponent(dq)}&page=${page}&remember=1${filterQs}` : null)
  const recent = useApi<{ items: string[] }>('/api/v1/foods/recent-searches')
  const sources = useApi<{ sources: { id: string; live: boolean }[] }>('/api/v1/sources')
  const live = (id: string) => !!sources.data?.sources.find((s) => s.id === id && s.live)

  async function searchOnline(provider: 'off' | 'usda') {
    setOnlineBusy(true)
    setOnlineError(null)
    try {
      const r = await api<{ items: Food[] }>('/api/v1/foods/external-search', { body: { provider, q: dq } })
      setOnline({ provider, items: r.items })
    } catch (e) {
      setOnlineError(e as ApiError)
    } finally {
      setOnlineBusy(false)
    }
  }

  return (
    <>
      <div className="relative mb-3">
        <span className="absolute start-3.5 top-1/2 -translate-y-1/2 muted text-[18px]"><Icon name="magnifier" /></span>
        <input
          className="field !ps-10"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoFocus
          placeholder={t('add.searchPlaceholder')}
          aria-label={t('add.searchPlaceholder')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
            setOnline(null)
          }}
        />
      </div>
      <div className="chips mb-3" aria-label={t('add.filters')}>
        {(['all', 'complete', 'barcode'] as const).map((f) => (
          <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => { setFilter(f); setPage(1) }}>
            {t(`add.filter.${f}` as MessageKey)}
          </button>
        ))}
      </div>

      {dq.length < 2 && recent.data && recent.data.items.length > 0 && (
        <>
          <div className="sec-t"><span>{t('add.recentSearches')}</span></div>
          <div className="flex flex-wrap gap-2">
            {recent.data.items.map((r) => (
              <button key={r} className="chip" onClick={() => setQ(r)}>{r}</button>
            ))}
          </div>
        </>
      )}

      {res.error && <ErrorBox error={res.error} onRetry={res.reload} t={t} />}
      {res.loading && <><Skeleton h={56} /><Skeleton h={56} /><Skeleton h={56} /></>}
      {res.data && res.data.items.length > 0 && (
        <section className="sect-b mb-3" aria-label={t('add.tab.search')}>
          {res.data.items.map((f) => <FoodRow key={f.id} food={f} onClick={() => onPick(f)} />)}
        </section>
      )}
      {res.data && (res.data.hasMore || page > 1) && (
        <div className="flex justify-between mb-4">
          <button className="btn sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}><Icon name="chevronLeft" /></button>
          <span className="small muted self-center">{t('common.page', { n: page })}</span>
          <button className="btn sm" disabled={!res.data.hasMore} onClick={() => setPage((p) => p + 1)}><Icon name="chevronRight" /></button>
        </div>
      )}
      {res.data && res.data.items.length === 0 && <Empty icon="magnifier" title={t('add.noResults')} />}

      {dq.length >= 2 && res.data && (
        <div className="grid gap-2 mt-2">
          {live('off') && (
            <button className="btn tinted" onClick={() => searchOnline('off')} disabled={onlineBusy}>
              <Icon name="globe" /> {onlineBusy ? t('common.loading') : t('add.searchOnline')}
            </button>
          )}
          {live('usda') && (
            <button className="btn" onClick={() => searchOnline('usda')} disabled={onlineBusy}>
              <Icon name="globe" /> {t('add.searchUsda')}
            </button>
          )}
          <Link className="btn plain" href={`/contribute?name=${encodeURIComponent(dq)}`}>
            <Icon name="plusCircle" /> {t('add.contribute')}
          </Link>
        </div>
      )}
      {onlineError && <div className="mt-3"><ErrorBox error={onlineError} t={t} /></div>}
      {online && (
        <>
          <div className="sec-t"><span>{t('add.onlineResults')}</span><span>{t(`source.${online.provider}` as MessageKey)}</span></div>
          {online.items.length === 0 ? <Empty icon="globe" title={t('add.noResults')} /> : (
            <section className="sect-b">{online.items.map((f) => <FoodRow key={f.id} food={f} onClick={() => onPick(f)} />)}</section>
          )}
        </>
      )}
    </>
  )
}

function ListTab({ path, empty, icon, onPick }: { path: string; empty: string; icon: string; onPick: (f: Food) => void }) {
  const { t } = useApp()
  const r = useApi<{ items: Food[] }>(path)
  if (r.error) return <ErrorBox error={r.error} onRetry={r.reload} t={t} />
  if (!r.data) return <><Skeleton h={56} /><Skeleton h={56} /></>
  if (!r.data.items.length) return <Empty icon={icon} title={empty} />
  return <section className="sect-b">{r.data.items.map((f) => <FoodRow key={f.id} food={f} onClick={() => onPick(f)} />)}</section>
}

function RecipesTab({ onPick }: { onPick: (f: SheetFood) => void }) {
  const { t, fmt } = useApp()
  const r = useApi<{ items: RecipeDto[] }>('/api/v1/recipes')
  if (r.error) return <ErrorBox error={r.error} onRetry={r.reload} t={t} />
  return (
    <>
      <Link href="/recipes/new" className="btn tinted mb-3"><Icon name="plus" /> {t('add.newRecipe')}</Link>
      {!r.data ? <Skeleton h={56} /> : r.data.items.length === 0 ? <Empty icon="book" title={t('add.noRecipes')} /> : (
        <section className="sect-b">
          {r.data.items.map((x) => (
            <div key={x.id} className="lrow">
              <button
                className="lrow-m text-start"
                onClick={() =>
                  onPick({
                    foodId: null,
                    recipeId: x.id,
                    name: x.name,
                    brand: null,
                    source: 'recipe',
                    // the server recomputes from the recipe; this basis drives the live preview
                    basis: x.nutrition.weightG
                      ? { basisUnit: 'g', nutrients: Object.fromEntries(Object.entries(x.nutrition.perServing).map(([k, v]) => [k, ((v as number) * x.servings * 100) / x.nutrition.weightG!])), flags: x.nutrition.flags, servings: [{ id: 'portion', label: t('recipe.perPortion'), quantity: x.nutrition.weightG / x.servings, unit: 'g' }], defaultServingId: 'portion' }
                      : { basisUnit: 'serving', nutrients: x.nutrition.perServing, flags: x.nutrition.flags, servings: [{ id: 'portion', label: t('recipe.perPortion'), quantity: 1, unit: 'serving' }], defaultServingId: 'portion' },
                    license: null,
                    attribution: t('source.recipe'),
                  })
                }
              >
                <span className="lrow-t">{x.name}</span>
                <span className="lrow-s">{x.nutrition.perServing.energy !== undefined ? fmt.energy(x.nutrition.perServing.energy) : '?'} · {t('recipe.perPortion')}</span>
              </button>
              <Link className="iconbtn" href={`/recipes/${x.id}`} aria-label={t('common.edit')}><Icon name="pencil" /></Link>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

function MealsTab({ date, meal }: { date: string; meal: string }) {
  const { t, fmt } = useApp()
  const router = useRouter()
  const r = useApi<{ items: { id: string; name: string; items: unknown[]; totals: Totals }[] }>('/api/v1/saved-meals')
  async function log(id: string) {
    try {
      await api(`/api/v1/saved-meals/${id}/log`, { body: { date, mealSlot: meal } })
      invalidate('/api/v1/diary/', '/api/v1/analytics/')
      toast(t('common.saved'))
      router.push(date === localISO() ? '/' : `/?date=${date}`)
    } catch (e) {
      toast((e as Error).message, true)
    }
  }
  async function remove(id: string) {
    await api(`/api/v1/saved-meals/${id}`, { method: 'DELETE' })
    invalidate('/api/v1/saved-meals')
  }
  if (r.error) return <ErrorBox error={r.error} onRetry={r.reload} t={t} />
  if (!r.data) return <Skeleton h={56} />
  if (!r.data.items.length) return <Empty icon="bookmark" title={t('add.noMeals')} />
  return (
    <section className="sect-b">
      {r.data.items.map((m) => (
        <div key={m.id} className="lrow">
          <span className="lrow-m">
            <span className="lrow-t">{m.name}</span>
            <span className="lrow-s">{t('dash.entries', { n: m.items.length })}{m.totals.totals.energy !== undefined ? ` · ${fmt.energy(m.totals.totals.energy)}` : ''}</span>
          </span>
          <button className="iconbtn" onClick={() => remove(m.id)} aria-label={t('common.delete')}><Icon name="trash" /></button>
          <button className="btn tinted xs" onClick={() => log(m.id)}>{t('add.logMeal')}</button>
        </div>
      ))}
    </section>
  )
}

function QuickTab({ date, meal }: { date: string; meal: string }) {
  const { t, user } = useApp()
  const router = useRouter()
  const [name, setName] = useState('')
  const [vals, setVals] = useState<Record<string, number | null>>({ energy: null, protein: null, carbohydrate: null, fat: null })
  const [busy, setBusy] = useState(false)
  const kj = user.energyUnit === 'kj'
  async function save() {
    const nutrients: Record<string, number> = {}
    for (const [k, v] of Object.entries(vals)) if (v !== null) nutrients[k] = k === 'energy' && kj ? v / 4.184 : v
    setBusy(true)
    try {
      await api('/api/v1/diary/entries', { body: { date, mealSlot: meal, custom: { name: name.trim(), nutrients }, amount: 1, unit: 'serving', sourceKind: 'custom', estimated: true } })
      invalidate('/api/v1/diary/', '/api/v1/analytics/')
      toast(t('add.logged', { name: name.trim() }))
      router.push(date === localISO() ? '/' : `/?date=${date}`)
    } catch (e) {
      toast((e as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  const field = (k: string, label: string) => (
    <div>
      <label className="lbl" htmlFor={'q-' + k}>{label}</label>
      <NumberInput id={'q-' + k} value={vals[k]} onChange={(v) => setVals((s) => ({ ...s, [k]: v }))} placeholder={t('common.unknown')} className="field on2" />
    </div>
  )
  return (
    <div className="card">
      <h2>{t('add.quickTitle')}</h2>
      <p className="small muted mb-3">{t('add.quickHint')}</p>
      <label className="lbl" htmlFor="q-name">{t('common.name')}</label>
      <input id="q-name" className="field mb-3 on2" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="form-grid mb-4">
        {field('energy', `${t('nutrient.energy')} (${kj ? 'kJ' : 'kcal'})`)}
        {field('protein', `${t('nutrient.protein')} (g)`)}
        {field('carbohydrate', `${t('nutrient.carbohydrate')} (g)`)}
        {field('fat', `${t('nutrient.fat')} (g)`)}
      </div>
      <button className="btn primary" disabled={busy || !name.trim()} onClick={save}>{t('food.log')}</button>
    </div>
  )
}
