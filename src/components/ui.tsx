'use client'
// Shared UI primitives in the openGym idiom.
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import type { ApiError } from '@/lib/client/api'

export function Header({ title, sub, right, back }: { title: string; sub?: ReactNode; right?: ReactNode; back?: { label: string; onClick: () => void } }) {
  return (
    <header className="hdr">
      <div>
        {back && (
          <button className="btn plain sm" style={{ padding: '4px 0', marginBottom: 6, marginInlineStart: -4 }} onClick={back.onClick}>
            <Icon name="chevronLeft" />
            <span>{back.label}</span>
          </button>
        )}
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {right}
    </header>
  )
}

export function Section({ title, footer, children, className = '' }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'sect ' + className}>
      {title && <span className="sect-t">{title}</span>}
      <div className="sect-b">{children}</div>
      {footer && <div className="sect-f">{footer}</div>}
    </section>
  )
}

export function Row({
  icon,
  tint,
  title,
  subtitle,
  value,
  chevron,
  onClick,
  danger,
  children,
  href,
}: {
  icon?: string
  tint?: string
  title: ReactNode
  subtitle?: ReactNode
  value?: ReactNode
  chevron?: boolean
  onClick?: () => void
  danger?: boolean
  children?: ReactNode
  href?: string
}) {
  const inner = (
    <>
      {icon && (
        <span className="lrow-i" style={tint ? ({ '--tint': tint } as React.CSSProperties) : undefined}>
          <Icon name={icon} />
        </span>
      )}
      <span className="lrow-m">
        <span className="lrow-t">{title}</span>
        {subtitle && <span className="lrow-s">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="lrow-v">{value}</span>}
      {children}
      {chevron && (
        <span className="lrow-c">
          <Icon name="chevronRight" />
        </span>
      )}
    </>
  )
  const cls = 'lrow' + (onClick || href ? ' tap' : '') + (danger ? ' danger' : '')
  if (href)
    return (
      <a className={cls} href={href}>
        {inner}
      </a>
    )
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick}>
        {inner}
      </button>
    )
  return <div className={cls}>{inner}</div>
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className="switch" onClick={() => onChange(!checked)} />
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div style={{ marginBottom: 12 }}>
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      {children(id)}
      {hint && <div className="small muted" style={{ margin: '6px 2px 0' }}>{hint}</div>}
    </div>
  )
}

/** Decimal input that accepts both "1.5" and "1,5" and reports null for empty. */
export function NumberInput({
  value,
  onChange,
  id,
  placeholder,
  className = 'field',
  min = 0,
  ariaLabel,
  autoFocus,
}: {
  value: number | null
  onChange: (v: number | null) => void
  id?: string
  placeholder?: string
  className?: string
  min?: number
  ariaLabel?: string
  autoFocus?: boolean
}) {
  const [text, setText] = useState(value === null || Number.isNaN(value) ? '' : String(value))
  const last = useRef(value)
  useEffect(() => {
    if (value !== last.current) {
      setText(value === null ? '' : String(value))
      last.current = value
    }
  }, [value])
  return (
    <input
      id={id}
      className={className}
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      aria-label={ariaLabel}
      autoFocus={autoFocus}
      value={text}
      onChange={(e) => {
        const s = e.target.value.replace(',', '.')
        if (!/^\d*\.?\d*$/.test(s)) return
        setText(e.target.value)
        const n = s === '' || s === '.' ? null : Number(s)
        const v = n !== null && n >= min ? n : n === null ? null : min
        last.current = v
        onChange(v)
      }}
    />
  )
}

export function Sheet({ open, onClose, title, children, labelledBy }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? (title ? titleId : undefined)} tabIndex={-1} ref={ref}>
        <div className="grab" />
        {title && <h3 id={titleId}>{title}</h3>}
        {children}
      </div>
    </>,
    document.body,
  )
}

export function Empty({ icon = 'leaf', title, children, action }: { icon?: string; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <b>{title}</b>
      {children && <div className="small">{children}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

export function ErrorBox({ error, onRetry, t }: { error: ApiError; onRetry?: () => void; t: (k: 'common.offline' | 'common.error' | 'common.retry') => string }) {
  return (
    <div className={'banner ' + (error.offline ? '' : 'bad')} role="alert">
      <Icon name={error.offline ? 'cloudSlash' : 'warning'} />
      <div style={{ flex: 1 }}>
        {error.offline ? t('common.offline') : error.message || t('common.error')}
        {onRetry && (
          <div>
            <button className="btn plain xs" style={{ paddingInline: 0 }} onClick={onRetry}>
              {t('common.retry')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export function Skeleton({ h = 60, w, mb = 10 }: { h?: number; w?: string | number; mb?: number }) {
  return <div className="skeleton" style={{ height: h, width: w, marginBottom: mb }} aria-hidden="true" />
}

export function Bar({ value, max, color, label }: { value: number; max: number | null | undefined; color?: string; label?: string }) {
  const pct = max && max > 0 ? Math.min(100, (value / max) * 100) : 0
  const over = !!max && value > max * 1.02
  return (
    <div className={'bar' + (over ? ' over' : '')} role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max ?? undefined}>
      <i style={{ width: `${pct}%`, ...(color && !over ? ({ '--fill': color } as React.CSSProperties) : {}) }} />
    </div>
  )
}

// -------------------------------------------------------------------- toast --

type ToastMsg = { id: number; text: string; bad?: boolean }
let toasts: ToastMsg[] = []
const toastSubs = new Set<() => void>()
let tid = 0
export function toast(text: string, bad = false) {
  const t = { id: ++tid, text, bad }
  toasts = [...toasts, t]
  toastSubs.forEach((f) => f())
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id)
    toastSubs.forEach((f) => f())
  }, 2600)
}
export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      toastSubs.add(cb)
      return () => toastSubs.delete(cb)
    },
    () => toasts,
    () => toasts,
  )
  const last = list.at(-1)
  if (!last) return null
  return (
    <div className={'toast' + (last.bad ? ' bad' : '')} role="status" aria-live="polite">
      <Icon name={last.bad ? 'warning' : 'checkCircle'} />
      {last.text}
    </div>
  )
}
