'use client'
// Offline outbox. Logging food, drinks, supplements and weight works without a connection:
// the write is stored here (per user, in localStorage), shown at once in the day it belongs to
// (marked as pending), and sent when the connection is back. Every write carries an
// Idempotency-Key from its first attempt, so a retry never logs anything twice.
import { nutrientsFor, sumNutrients } from '@/lib/nutrients/calc'
import type { NutrientMap } from '@/lib/nutrients/registry'
import type { Day, Entry, StackItem } from './types'

export type Preview =
  | { kind: 'entry'; date: string; mealSlot: string; name: string; brand?: string | null; amount: number; unit: string; nutrients: NutrientMap; ml?: number }
  | { kind: 'remove'; id: string }
  | { kind: 'duplicate'; id: string }
  | { kind: 'patch'; id: string; amount?: number; unit?: string; mealSlot?: string }
  | { kind: 'intake'; date: string; supplementId: string; time?: string }

export interface Op {
  id: string
  method: string
  path: string
  body?: unknown
  at: number
  preview?: Preview
  /** a short name for messages: "Banane" */
  label?: string
}

export const PENDING = 'pending:'

/** Writes that may wait for the connection. Everything else (settings, targets) needs it. */
const QUEUEABLE: [string, RegExp][] = [
  ['POST', /^\/api\/v1\/diary\/entries$/],
  ['PATCH', /^\/api\/v1\/diary\/entries\/[^/]+$/],
  ['DELETE', /^\/api\/v1\/diary\/entries\/[^/]+$/],
  ['POST', /^\/api\/v1\/diary\/entries\/[^/]+\/duplicate$/],
  ['POST', /^\/api\/v1\/diary\/copy$/],
  ['POST', /^\/api\/v1\/intakes$/],
  ['DELETE', /^\/api\/v1\/intakes\/[^/]+$/],
  ['POST', /^\/api\/v1\/body-weights$/],
]
export const queueable = (method: string, path: string) => QUEUEABLE.some(([m, r]) => m === method && r.test(path))

// ------------------------------------------------------------------ storage --

let user: string | null = null
let ops: Op[] = []
let syncing = false
let lastError: string | null = null
const subs = new Set<() => void>()
const key = () => `on-outbox:${user}`

function load() {
  try {
    ops = user ? (JSON.parse(localStorage.getItem(key()) ?? '[]') as Op[]) : []
  } catch {
    ops = []
  }
}
function save() {
  try {
    if (user) localStorage.setItem(key(), JSON.stringify(ops))
  } catch {
    // storage full or blocked: the queue still lives for this session
  }
  snap = { pending: ops.length, syncing, error: lastError }
  subs.forEach((f) => f())
}

export function setOutboxUser(id: string | null) {
  if (id === user) return
  user = id
  load()
  save()
  if (ops.length) void flush()
}
export const outboxReady = () => user !== null
export const pendingOps = () => ops

// ------------------------------------------------------------------ enqueue --

/** Store a write for later. Writes about an entry that is itself still waiting are merged. */
export function enqueue(op: Op): unknown {
  const target = /\/diary\/entries\/([^/]+)/.exec(op.path)?.[1]
  const waiting = target?.startsWith(encodeURIComponent(PENDING)) || target?.startsWith(PENDING) ? decodeURIComponent(target).slice(PENDING.length) : null
  if (waiting) {
    const orig = ops.find((o) => o.id === waiting)
    if (!orig) return { queued: true }
    if (op.method === 'DELETE') ops = ops.filter((o) => o !== orig)
    else if (op.method === 'PATCH') {
      const b = op.body as { amount?: number; unit?: string; mealSlot?: string; date?: string }
      const ob = orig.body as Record<string, unknown>
      const p = orig.preview?.kind === 'entry' ? orig.preview : null
      if (p && b.amount && (b.unit ?? p.unit) === p.unit) p.nutrients = scale(p.nutrients, b.amount / p.amount)
      orig.body = { ...ob, ...b }
      if (p) Object.assign(p, { amount: b.amount ?? p.amount, mealSlot: b.mealSlot ?? p.mealSlot, date: b.date ?? p.date })
    } else if (op.path.endsWith('/duplicate')) {
      ops.push({ ...orig, id: op.id, at: op.at, preview: orig.preview && { ...orig.preview } })
    }
    save()
    return { queued: true }
  }
  ops.push(op)
  save()
  return synthetic(op)
}

/** What the caller gets back instead of the server's answer. */
function synthetic(op: Op) {
  const p = op.preview
  if (p?.kind === 'entry') return { queued: true, entry: pendingEntry(op.id, p) }
  return { queued: true }
}

function scale(n: NutrientMap, f: number): NutrientMap {
  const out: NutrientMap = {}
  for (const [k, v] of Object.entries(n)) if (typeof v === 'number') out[k as keyof NutrientMap] = v * f
  return out
}

/** A preview for a new diary entry, worked out from the request body where it can be. */
export function entryPreview(body: Record<string, unknown>, extra?: { name?: string; nutrients?: NutrientMap }): Preview | undefined {
  const date = body.date as string
  const mealSlot = body.mealSlot as string
  const amount = Number(body.amount)
  const unit = String(body.unit)
  const custom = body.custom as { name: string; nutrients: NutrientMap } | undefined
  const snap = body.snapshot as { name: string; brand?: string | null; basisUnit: 'g' | 'ml' | 'serving'; nutrients: NutrientMap; servings?: never[]; defaultServingId?: string | null } | undefined
  let nutrients = extra?.nutrients
  let name = extra?.name
  if (custom) {
    nutrients ??= scale(custom.nutrients, amount)
    name ??= custom.name
  } else if (snap) {
    try {
      nutrients ??= nutrientsFor({ basisUnit: snap.basisUnit, nutrients: snap.nutrients, servings: snap.servings ?? [], defaultServingId: snap.defaultServingId ?? null }, { amount, unit }).nutrients
    } catch {
      nutrients ??= {}
    }
    name ??= snap.name
  }
  if (!date || !mealSlot || !name) return undefined
  return { kind: 'entry', date, mealSlot, name, brand: snap?.brand ?? null, amount, unit, nutrients: nutrients ?? {}, ml: unit === 'ml' ? amount : undefined }
}

function pendingEntry(id: string, p: Extract<Preview, { kind: 'entry' }>): Entry & { ml: number; pending: true } {
  return {
    id: PENDING + id,
    date: p.date,
    mealSlot: p.mealSlot,
    foodId: null,
    recipeId: null,
    sourceKind: 'pending',
    name: p.name,
    brand: p.brand ?? null,
    amount: p.amount,
    unit: p.unit,
    equivalentQuantity: null,
    equivalentUnit: null,
    nutrients: p.nutrients,
    nutrientFlags: {},
    estimated: false,
    snapshot: { foodId: null, source: 'pending', name: p.name, brand: p.brand ?? null, basisUnit: 'serving', nutrients: p.nutrients, flags: {}, density: null, servings: [], defaultServingId: null },
    ml: p.ml ?? 0,
    pending: true,
  } as unknown as Entry & { ml: number; pending: true }
}

// ----------------------------------------------------------------- overlays --

/** The cached answer for `path` with the waiting writes applied on top. */
export function overlay(path: string, data: unknown): unknown {
  if (!ops.length || !data) return data
  const day = /^\/api\/v1\/diary\/(\d{4}-\d{2}-\d{2})$/.exec(path)
  if (day) return overlayDay(data as Day)
  const stack = /^\/api\/v1\/stack\?date=(\d{4}-\d{2}-\d{2})/.exec(path)
  if (stack) return overlayStack(data as { items: StackItem[] }, stack[1])
  return data
}

function overlayDay(src: Day): Day {
  const meals = src.meals.map((m) => ({ ...m, entries: [...m.entries] }))
  let drinks = [...src.drinks.entries]
  let changed = false
  const find = (id: string) => meals.flatMap((m) => m.entries).find((e) => e.id === id) ?? drinks.find((e) => e.id === id)
  const put = (e: Entry & { ml?: number }) => {
    if (e.mealSlot === 'drinks') drinks.push({ ...e, ml: e.ml ?? (e.unit === 'ml' ? e.amount : 0) })
    else {
      let m = meals.find((x) => x.id === e.mealSlot)
      if (!m) meals.push((m = { id: e.mealSlot, name: e.mealSlot, entries: [], subtotal: src.meals[0]?.subtotal }))
      m.entries.push(e)
    }
  }
  for (const op of ops) {
    const p = op.preview
    if (!p) continue
    if (p.kind === 'entry' && p.date === src.date) {
      put(pendingEntry(op.id, p))
      changed = true
    } else if (p.kind === 'remove') {
      const before = drinks.length + meals.reduce((a, m) => a + m.entries.length, 0)
      for (const m of meals) m.entries = m.entries.filter((e) => e.id !== p.id)
      drinks = drinks.filter((e) => e.id !== p.id)
      changed ||= before !== drinks.length + meals.reduce((a, m) => a + m.entries.length, 0)
    } else if (p.kind === 'duplicate') {
      const e = find(p.id)
      if (e) {
        put({ ...e, id: PENDING + op.id, pending: true } as Entry)
        changed = true
      }
    } else if (p.kind === 'patch') {
      const e = find(p.id)
      if (e) {
        const f = p.amount && (p.unit ?? e.unit) === e.unit ? p.amount / e.amount : 1
        const next = { ...e, amount: p.amount ?? e.amount, nutrients: scale(e.nutrients, f), pending: true } as Entry & { ml?: number }
        if ('ml' in e) next.ml = (e as { ml: number }).ml * f
        for (const m of meals) m.entries = m.entries.map((x) => (x.id === e.id ? next : x))
        drinks = drinks.map((x) => (x.id === e.id ? (next as typeof x) : x))
        changed = true
      }
    }
  }
  if (!changed) return src
  const sum = (list: Entry[]) => sumNutrients(list.map((e) => ({ nutrients: e.nutrients, flags: e.nutrientFlags })))
  const all = [...meals.flatMap((m) => m.entries), ...drinks]
  const food = sum(all)
  const combined = { ...food, totals: { ...food.totals } }
  for (const [code, v] of Object.entries(src.totals.supplements.totals)) {
    const k = code as keyof typeof combined.totals
    combined.totals[k] = (combined.totals[k] ?? 0) + (v as number)
  }
  return {
    ...src,
    meals: meals.map((m) => ({ ...m, subtotal: sum(m.entries) })),
    // like the server: alcoholic drinks do not count toward the water goal
    drinks: { entries: drinks, ml: Math.round(drinks.reduce((a, e) => a + ((e.nutrients.alcohol ?? 0) > 0 ? 0 : (e.ml ?? 0)), 0)), subtotal: sum(drinks) },
    totals: { ...src.totals, food, combined },
  }
}

function overlayStack(src: { items: StackItem[] }, date: string) {
  const taken = ops.flatMap((o) => (o.preview?.kind === 'intake' && o.preview.date === date ? [o.preview] : []))
  if (!taken.length) return src
  return {
    ...src,
    items: src.items.map((i) => {
      const mine = taken.filter((x) => x.supplementId === i.supplementId)
      if (!mine.length) return i
      const doses = i.today.doses.map((d) => ({ ...d }))
      for (const x of mine) {
        const d = doses.find((d) => !d.taken && (!x.time || d.time === x.time)) ?? doses.find((d) => !d.taken)
        if (d) d.taken = true
      }
      return { ...i, today: { ...i.today, doses, intakeCount: i.today.intakeCount + mine.length } }
    }),
  }
}

// -------------------------------------------------------------------- flush --

let retryAt = 0
let backoff = 5000
let onSynced: (() => void) | null = null
let onFailed: ((label: string, message: string) => void) | null = null
export function onOutbox(synced: () => void, failed: (label: string, message: string) => void) {
  onSynced = synced
  onFailed = failed
}

/** Send what is waiting, oldest first. Stops at the first network problem and tries again later. */
export async function flush(force = false): Promise<void> {
  if (syncing || !ops.length || !user) return
  if (!force && Date.now() < retryAt) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  syncing = true
  lastError = null
  save()
  let sent = 0
  try {
    while (ops.length) {
      const op = ops[0]
      let res: Response
      try {
        res = await fetch(op.path, {
          method: op.method,
          headers: { accept: 'application/json', 'idempotency-key': op.id, ...(op.body !== undefined ? { 'content-type': 'application/json' } : {}) },
          body: op.body !== undefined ? JSON.stringify(op.body) : undefined,
          credentials: 'same-origin',
          signal: AbortSignal.timeout(15000),
        })
      } catch {
        retryAt = Date.now() + backoff
        backoff = Math.min(backoff * 2, 120_000)
        return
      }
      if (res.status === 401) return // signed out: keep everything for when they are back
      if (res.status >= 500 || res.status === 429) {
        lastError = `HTTP ${res.status}`
        retryAt = Date.now() + backoff
        backoff = Math.min(backoff * 2, 120_000)
        return
      }
      ops = ops.slice(1)
      // a delete of something already gone is done; any other refusal will not get better by retrying
      // (an intake already logged, e.g. from a notification, is done too)
      if (!res.ok && !(op.method === 'DELETE' && res.status === 404) && !(res.status === 409 && op.path === '/api/v1/intakes')) {
        const msg = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${res.status}`
        onFailed?.(op.label ?? '', msg)
      }
      sent++
      save()
    }
    backoff = 5000
  } finally {
    syncing = false
    save()
    if (sent) onSynced?.()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flush(true))
  window.addEventListener('focus', () => void flush())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void flush())
  setInterval(() => void flush(), 20_000)
}

// -------------------------------------------------------------------- state --

let snap = { pending: 0, syncing: false, error: null as string | null }
export const outboxSnapshot = () => snap
export function subscribeOutbox(cb: () => void) {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}
