'use client'
// Browser-side API client: typed errors, offline detection, a tiny cache with revalidation.
import { useCallback, useEffect, useSyncExternalStore } from 'react'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
  }
  get offline() {
    return this.status === 0
  }
}

interface Opts {
  method?: string
  body?: unknown
  form?: FormData
  signal?: AbortSignal
}

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body)
    headers['content-type'] = 'application/json'
  }
  let res: Response
  try {
    res = await fetch(path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, credentials: 'same-origin', signal: opts.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'offline', 'offline')
  }
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error
    if (res.status === 401 && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('on:unauthenticated'))
    throw new ApiError(res.status, err?.code ?? (data as { status?: string } | null)?.status ?? 'http_' + res.status, err?.message ?? res.statusText, err?.details ?? data)
  }
  return data as T
}

// ------------------------------------------------------------------- cache --
// A small external store: one entry per GET path, shared by every component that reads it.
// Stale data stays on screen while a refetch runs.

interface Entry {
  data?: unknown
  error: ApiError | null
}
const EMPTY: Entry = { error: null }
const entries = new Map<string, Entry>()
const mounted = new Map<string, number>()
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

async function fetchPath(path: string) {
  try {
    const data = await api(path)
    entries.set(path, { data, error: null })
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError(0, 'offline', String(e))
    entries.set(path, { data: entries.get(path)?.data, error: err })
  }
  notify()
}

/** Refetch every mounted path that starts with one of the prefixes; drop the others from the cache. */
export function invalidate(...prefixes: string[]) {
  for (const key of [...entries.keys()]) {
    if (!prefixes.some((p) => key.startsWith(p))) continue
    if (mounted.get(key)) void fetchPath(key)
    else entries.delete(key)
  }
}

if (typeof window !== 'undefined') {
  const refreshAll = () => mounted.forEach((n, key) => n > 0 && void fetchPath(key))
  window.addEventListener('online', refreshAll)
  window.addEventListener('focus', refreshAll)
}

export interface ApiState<T> {
  data: T | undefined
  error: ApiError | null
  loading: boolean
  reload: () => Promise<void>
  setData: (d: T) => void
}

const subscribe = (cb: () => void) => {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

export function useApi<T>(path: string | null): ApiState<T> {
  const entry = useSyncExternalStore(subscribe, () => (path ? (entries.get(path) ?? EMPTY) : EMPTY), () => EMPTY)
  useEffect(() => {
    if (!path) return
    mounted.set(path, (mounted.get(path) ?? 0) + 1)
    void fetchPath(path)
    return () => {
      mounted.set(path, (mounted.get(path) ?? 1) - 1)
    }
  }, [path])
  const reload = useCallback(() => (path ? fetchPath(path) : Promise.resolve()), [path])
  const setData = useCallback(
    (d: T) => {
      if (!path) return
      entries.set(path, { data: d, error: null })
      notify()
    },
    [path],
  )
  const data = entry.data as T | undefined
  return { data, error: entry.error, loading: !!path && data === undefined && !entry.error, reload, setData }
}

// ----------------------------------------------------------------- online --

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
}
