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

/**
 * Bottom sheet. Swipe it down to close (from the grab bar, the title, or anywhere once the
 * content is scrolled to the top). It rides above the on-screen keyboard: the visual viewport
 * tells how much of the screen the keyboard covers. `full` gives it a fixed tall height, for
 * search sheets whose results must appear right under the field instead of below the keyboard.
 */
export function Sheet({ open, onClose, title, children, labelledBy, full }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; labelledBy?: string; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const scrimRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    document.addEventListener('keydown', onKey)
    const prev = document.activeElement as HTMLElement | null
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true })
    document.body.style.overflow = 'hidden'

    // keyboard: lift the sheet by the part of the layout viewport the keyboard hides
    const vv = window.visualViewport
    const fit = () => {
      const el = ref.current
      if (!el || !vv) return
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      el.style.setProperty('--kb', kb > 60 ? `${kb}px` : '0px')
      el.style.setProperty('--vvh', `${vv.height}px`)
      el.classList.toggle('kb', kb > 60)
    }
    fit()
    vv?.addEventListener('resize', fit)
    vv?.addEventListener('scroll', fit)

    // swipe down to dismiss
    const el = ref.current
    let y0 = 0
    let t0 = 0
    let dy = 0
    let tracking = false
    let dragging = false
    const fromHandle = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('.grab, .sheet-hd')
    const setY = (y: number) => {
      if (!el) return
      el.style.transform = y ? `translateY(${y}px)` : ''
      if (scrimRef.current) scrimRef.current.style.opacity = String(Math.max(0, 1 - y / 400))
    }
    const start = (e: TouchEvent) => {
      if (!el || e.touches.length !== 1) return
      tracking = fromHandle(e.target) || el.scrollTop <= 0
      y0 = e.touches[0].clientY
      t0 = performance.now()
      dy = 0
      dragging = false
    }
    const move = (e: TouchEvent) => {
      if (!tracking || !el) return
      const d = e.touches[0].clientY - y0
      if (!dragging) {
        if (d < 6) {
          if (d < -6) tracking = false
          return
        }
        if (!fromHandle(e.target) && el.scrollTop > 0) {
          tracking = false
          return
        }
        dragging = true
        el.classList.remove('settle')
        el.classList.add('dragging')
        ;(document.activeElement as HTMLElement | null)?.blur?.()
      }
      e.preventDefault()
      dy = Math.max(0, d)
      setY(dy)
    }
    const end = () => {
      if (!el || !dragging) {
        tracking = false
        return
      }
      const v = dy / Math.max(1, performance.now() - t0)
      el.classList.remove('dragging')
      el.classList.add('settle')
      tracking = dragging = false
      if (dy > 120 || (v > 0.5 && dy > 30)) {
        setY(el.offsetHeight + 40)
        setTimeout(() => close.current(), 200)
      } else setY(0)
    }
    el?.addEventListener('touchstart', start, { passive: true })
    el?.addEventListener('touchmove', move, { passive: false })
    el?.addEventListener('touchend', end)
    el?.addEventListener('touchcancel', end)
    return () => {
      document.removeEventListener('keydown', onKey)
      vv?.removeEventListener('resize', fit)
      vv?.removeEventListener('scroll', fit)
      el?.removeEventListener('touchstart', start)
      el?.removeEventListener('touchmove', move)
      el?.removeEventListener('touchend', end)
      el?.removeEventListener('touchcancel', end)
      document.body.style.overflow = ''
      prev?.focus?.({ preventScroll: true })
    }
  }, [open])
  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <>
      <div className="scrim" ref={scrimRef} onClick={onClose} />
      <div className={'sheet' + (full ? ' full' : '')} role="dialog" aria-modal="true" aria-labelledby={labelledBy ?? (title ? titleId : undefined)} tabIndex={-1} ref={ref}>
        <div className="sheet-hd">
          <div className="grab" />
          {title && <h3 id={titleId}>{title}</h3>}
        </div>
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

/** A compact date button ("Today", "Yesterday", "3 Oct 2026") that opens the native date picker. */
export function DatePill({ value, onChange, label, max, format }: { value: string; onChange: (v: string) => void; label: string; max?: string; format: (iso: string) => string }) {
  return (
    <span className="pill-date">
      {format(value)}
      <input
        type="date"
        value={value}
        max={max}
        aria-label={label}
        onClick={(e) => {
          try {
            ;(e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()
          } catch {}
        }}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </span>
  )
}
