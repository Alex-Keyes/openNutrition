// Calorie ring. Green fills toward the goal; past the goal the overshoot shows in orange.
export function Ring({ value, goal, size = 148, stroke = 12, children, label }: { value: number; goal: number | null | undefined; size?: number; stroke?: number; children?: React.ReactNode; label: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = goal && goal > 0 ? value / goal : 0
  const main = Math.min(1, pct)
  const over = goal ? Math.min(1, Math.max(0, pct - 1)) : 0
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        {goal ? (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--acc)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${main * c} ${c}`} style={{ transition: 'stroke-dasharray 300ms var(--ease)' }} />
        ) : null}
        {over > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--orange)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${over * c} ${c}`} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}
