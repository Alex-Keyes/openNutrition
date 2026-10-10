'use client'
// Lightweight SVG charts. One y-axis per chart, thin marks (2px lines, bars with 4px rounded
// data ends and 2px gaps), recessive grid, a hover/tap tooltip, and a table view so nothing
// depends on colour or on hovering. No chart library: these two forms are all the app needs.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(320)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p
  return 10 * p
}

const PAD = { l: 40, r: 10, t: 10, b: 22 }

interface Tip {
  x: number
  content: ReactNode
}

function Tooltip({ tip, width }: { tip: Tip | null; width: number }) {
  if (!tip) return null
  const left = Math.min(Math.max(tip.x - 70, 0), width - 150)
  return (
    <div className="absolute top-0 z-10 pointer-events-none rounded-[10px] bg-surface-3 px-2.5 py-1.5 text-[13px] shadow-lg" style={{ left, width: 150 }} role="status">
      {tip.content}
    </div>
  )
}

export interface BarDatum {
  date: string
  value: number | null
  target?: number | null
  incomplete?: boolean
}

export function BarChart({
  data,
  color = 'var(--acc)',
  height = 180,
  formatValue,
  formatDate,
  label,
  targetLabel,
  onSelect,
}: {
  data: BarDatum[]
  color?: string
  height?: number
  formatValue: (v: number) => string
  formatDate: (d: string) => string
  label: string
  targetLabel: string
  onSelect?: (date: string) => void
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(1, ...data.map((d) => Math.max(d.value ?? 0, d.target ?? 0))))
  const iw = width - PAD.l - PAD.r
  const ih = height - PAD.t - PAD.b
  const slot = iw / Math.max(1, data.length)
  const gap = data.length > 60 ? 1 : 2
  const bw = Math.max(1, slot - gap)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const grid = [0, max / 2, max]
  const r = Math.min(4, bw / 2)
  const hd = hover !== null ? data[hover] : null
  // the target is a step line: it changes only where the user changed their target
  const targetPath = data
    .map((d, i) => (d.target ? `${i === 0 || !data[i - 1].target ? 'M' : 'L'}${PAD.l + i * slot},${y(d.target)}H${PAD.l + (i + 1) * slot}` : ''))
    .join('')

  return (
    <div ref={ref} className="relative select-none">
      <svg width={width} height={height} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={PAD.l} x2={width - PAD.r} y1={y(g)} y2={y(g)} stroke="var(--sep)" strokeWidth={0.5} />
            <text x={PAD.l - 6} y={y(g) + 4} textAnchor="end" fontSize={11} fill="var(--label-3)">{formatValue(g)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          if (d.value === null || d.value <= 0) return null
          const x = PAD.l + i * slot + gap / 2
          const top = y(d.value)
          const h = PAD.t + ih - top
          const rr = Math.min(r, h)
          return (
            <path
              key={d.date}
              d={`M${x},${PAD.t + ih}V${top + rr}Q${x},${top} ${x + rr},${top}H${x + bw - rr}Q${x + bw},${top} ${x + bw},${top + rr}V${PAD.t + ih}Z`}
              fill={color}
              opacity={hover === null || hover === i ? 1 : 0.55}
            />
          )
        })}
        {data.map((d, i) =>
          d.incomplete && d.value !== null ? <circle key={'m' + d.date} cx={PAD.l + i * slot + slot / 2} cy={y(d.value) - 6} r={2.5} fill="var(--orange)" /> : null,
        )}
        {targetPath && <path d={targetPath} fill="none" stroke="var(--label-2)" strokeWidth={1.5} strokeDasharray="4 3" />}
        {[0, Math.floor((data.length - 1) / 2), data.length - 1].filter((v, i, a) => a.indexOf(v) === i && data[v]).map((i) => (
          <text key={'x' + i} x={PAD.l + i * slot + slot / 2} y={height - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize={11} fill="var(--label-3)">{formatDate(data[i].date)}</text>
        ))}
        {/* hit targets: the whole column, taller and wider than the bar */}
        {data.map((d, i) => (
          <rect
            key={'h' + d.date}
            x={PAD.l + i * slot}
            y={PAD.t}
            width={slot}
            height={ih}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onTouchStart={() => setHover(i)}
            onClick={() => onSelect?.(d.date)}
            style={{ cursor: onSelect ? 'pointer' : 'default' }}
          >
            <title>{`${formatDate(d.date)}: ${d.value === null ? '–' : formatValue(d.value)}`}</title>
          </rect>
        ))}
      </svg>
      <Tooltip
        width={width}
        tip={
          hd && hover !== null
            ? {
                x: PAD.l + hover * slot + slot / 2,
                content: (
                  <>
                    <div className="muted">{formatDate(hd.date)}</div>
                    <div className="num font-semibold">{hd.value === null ? '–' : formatValue(hd.value)}{hd.incomplete ? ' ·' : ''}</div>
                    {hd.target ? <div className="muted num">{targetLabel}: {formatValue(hd.target)}</div> : null}
                  </>
                ),
              }
            : null
        }
      />
    </div>
  )
}

export interface LineSeries {
  name: string
  color: string
  points: { date: string; value: number | null }[]
}

export function LineChart({
  series,
  height = 180,
  formatValue,
  formatDate,
  label,
  minZero = true,
  connectGaps = false,
}: {
  series: LineSeries[]
  height?: number
  formatValue: (v: number) => string
  formatDate: (d: string) => string
  label: string
  minZero?: boolean
  /** join points across missing days (sparse measurements like body weight) */
  connectGaps?: boolean
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const dates = series[0]?.points.map((p) => p.date) ?? []
  const vals = series.flatMap((s) => s.points.map((p) => p.value).filter((v): v is number => v !== null))
  const vmax = Math.max(...vals, 0)
  const vmin = vals.length ? Math.min(...vals) : 0
  const pad = Math.max(0.5, (vmax - vmin) * 0.15)
  const hi = minZero ? niceMax(Math.max(1, vmax)) : Math.ceil(vmax + pad)
  const lo = minZero ? 0 : Math.floor(vmin - pad)
  const iw = width - PAD.l - PAD.r - (series.length > 1 ? 54 : 0)
  const ih = height - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (dates.length <= 1 ? iw / 2 : (i / (dates.length - 1)) * iw)
  const y = (v: number) => PAD.t + ih - ((v - lo) / Math.max(1e-9, hi - lo)) * ih
  const grid = [lo, (lo + hi) / 2, hi]

  function path(s: LineSeries) {
    let d = ''
    let pen = false
    s.points.forEach((p, i) => {
      if (p.value === null) {
        if (!connectGaps) pen = false
        return
      }
      d += `${pen ? 'L' : 'M'}${x(i)},${y(p.value)}`
      pen = true
    })
    return d
  }

  function onMove(e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const cx = ('touches' in e ? e.touches[0].clientX : e.clientX) - rect.left
    const i = Math.round(((cx - PAD.l) / Math.max(1, iw)) * (dates.length - 1))
    setHover(Math.max(0, Math.min(dates.length - 1, i)))
  }

  return (
    <div ref={ref} className="relative select-none">
      <svg width={width} height={height} role="img" aria-label={label} onMouseMove={onMove} onTouchMove={onMove} onTouchStart={onMove} onMouseLeave={() => setHover(null)}>
        {grid.map((g, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(g)} y2={y(g)} stroke="var(--sep)" strokeWidth={0.5} />
            <text x={PAD.l - 6} y={y(g) + 4} textAnchor="end" fontSize={11} fill="var(--label-3)">{formatValue(g)}</text>
          </g>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--label-3)" strokeWidth={1} />}
        {series.map((s) => (
          <path key={s.name} d={path(s)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {series.map((s) =>
          s.points.map((p, i) =>
            p.value !== null &&
            (hover === i || connectGaps || s.points.filter((q) => q.value !== null).length <= 2 || (!connectGaps && s.points[i - 1]?.value == null && s.points[i + 1]?.value == null)) ? (
              <circle key={s.name + i} cx={x(i)} cy={y(p.value)} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
            ) : null,
          ),
        )}
        {/* direct labels at the last known point, beside the plot */}
        {series.length > 1 &&
          series.map((s) => {
            const last = [...s.points].reverse().find((p) => p.value !== null)
            if (!last) return null
            return (
              <text key={'l' + s.name} x={PAD.l + iw + 6} y={y(last.value!) + 4} fontSize={11} fill="var(--label-2)">{s.name}</text>
            )
          })}
        {[0, Math.floor((dates.length - 1) / 2), dates.length - 1].filter((v, i, a) => a.indexOf(v) === i && dates[v]).map((i) => (
          <text key={'x' + i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'} fontSize={11} fill="var(--label-3)">{formatDate(dates[i])}</text>
        ))}
      </svg>
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 small muted" aria-hidden="true">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5"><i className="inline-block w-3 h-[3px] rounded" style={{ background: s.color }} />{s.name}</span>
          ))}
        </div>
      )}
      <Tooltip
        width={width}
        tip={
          hover !== null
            ? {
                x: x(hover),
                content: (
                  <>
                    <div className="muted">{formatDate(dates[hover])}</div>
                    {series.map((s) => (
                      <div key={s.name} className="flex justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5"><i className="inline-block w-2 h-2 rounded-full" style={{ background: s.color }} />{s.name}</span>
                        <span className="num">{s.points[hover].value === null ? '–' : formatValue(s.points[hover].value!)}</span>
                      </div>
                    ))}
                  </>
                ),
              }
            : null
        }
      />
    </div>
  )
}

/** The same numbers as a table, for screen readers and anyone who prefers reading them. */
export function DataTable({ caption, columns, rows, summary }: { caption: string; columns: string[]; rows: (string | number)[][]; summary: string }) {
  const id = useId()
  return (
    <details className="mt-2">
      <summary className="small muted cursor-pointer select-none" aria-controls={id}>{summary}</summary>
      <div className="overflow-x-auto mt-2" id={id}>
        <table className="w-full text-[13px] num">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="muted text-start">{columns.map((c) => <th key={c} className="text-start font-normal py-1 pe-3">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="hair">{r.map((c, j) => <td key={j} className="py-1 pe-3 whitespace-nowrap">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
