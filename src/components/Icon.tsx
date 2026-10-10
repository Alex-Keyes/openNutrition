// Icon set: the openGym drawing rules (24×24 grid, live area 3…21, round caps and joins,
// strokes only, inherits currentColor). Most glyphs are openGym's own; the food and
// supplement glyphs are new and follow the same rules.
import type { CSSProperties, ReactNode } from 'react'

const P: Record<string, ReactNode> = {
  house: <path d="M3.5 10.7 12 3.8l8.5 6.9M5.9 9.4V19a1.4 1.4 0 0 0 1.4 1.4h9.4A1.4 1.4 0 0 0 18.1 19V9.4" />,
  calendar: <><rect x="3.4" y="5.2" width="17.2" height="15.4" rx="3.2" /><path d="M8.2 3.4v3.4M15.8 3.4v3.4M3.4 10.2h17.2" /></>,
  chart: <path d="M4.5 20.2V13M9.5 20.2V6.4M14.5 20.2v-5.1M19.5 20.2V9.6" />,
  chartLine: <path d="M3.6 20.2V4.4M3.6 20.2h16.8M6.4 16.4l3.9-4.8 3.1 2.7 5.2-6.6" />,
  magnifier: <><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.4-4.4" /></>,
  gear: <><path d="M20.48 10.59 20.48 13.41 18.58 13.72 17.87 15.43 19 17 17 19 15.43 17.87 13.72 18.58 13.41 20.48 10.59 20.48 10.28 18.58 8.57 17.87 7 19 5 17 6.13 15.43 5.42 13.72 3.52 13.41 3.52 10.59 5.42 10.28 6.13 8.57 5 7 7 5 8.57 6.13 10.28 5.42 10.59 3.52 13.41 3.52 13.72 5.42 15.43 6.13 17 5 19 7 17.87 8.57 18.58 10.28Z" /><circle cx="12" cy="12" r="3.1" /></>,
  scale: <><rect x="3.4" y="4.4" width="17.2" height="16.2" rx="3.4" /><path d="M8.3 9.2a3.9 3.9 0 0 1 7.4 0" /><path d="M12 9.2v2.5M8.9 16.2h6.2" /></>,
  flame: <path d="M12 20.4c3.2 0 5.4-2.1 5.4-5.1 0-3.9-3.4-5.6-2.6-9.8-2.5.8-4 2.9-4 5.1 0 1-.5 1.6-1.2 1.6-.8 0-1.2-.7-1.2-1.8-1.1 1.2-1.8 2.9-1.8 4.9 0 3 2.2 5.1 5.4 5.1Z" />,
  clock: <><circle cx="12" cy="12" r="8.2" /><path d="M12 7.4V12l3.1 1.9" /></>,
  target: <><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1.1" /></>,
  star: <path d="m12 3.9 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" />,
  starFill: <path d="m12 3.9 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" fill="currentColor" stroke="none" />,
  sparkles: <><path d="m8.4 3.8 1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9L4.4 7.8l2.9-1.1Z" /><path d="m16.2 12.4.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8Z" /></>,
  bolt: <path d="M13.4 3.4 5.6 13.6h5.2l-.2 7 7.8-10.2h-5.2Z" />,
  plus: <path d="M12 5.2v13.6M5.2 12h13.6" />,
  minus: <path d="M5.2 12h13.6" />,
  plusCircle: <><circle cx="12" cy="12" r="8.2" /><path d="M12 8.2v7.6M8.2 12h7.6" /></>,
  check: <path d="m4.8 12.6 4.8 4.8L19.2 6.8" />,
  checkCircle: <><circle cx="12" cy="12" r="8.2" /><path d="m8.2 12.2 2.7 2.7 5.1-5.4" /></>,
  circle: <circle cx="12" cy="12" r="8.2" />,
  xmark: <path d="M6.2 6.2 17.8 17.8M17.8 6.2 6.2 17.8" />,
  pencil: <><path d="M17.1 3.9a2.1 2.1 0 0 1 3 3l-9.9 9.9-4 1 1-4Z" /><path d="m15.1 5.9 3 3" /></>,
  trash: <><path d="M4.8 6.6h14.4M9.4 6.6V4.8a1.2 1.2 0 0 1 1.2-1.2h2.8a1.2 1.2 0 0 1 1.2 1.2v1.8" /><path d="M6.6 6.6 7.4 19a1.6 1.6 0 0 0 1.6 1.4h6a1.6 1.6 0 0 0 1.6-1.4l.8-12.4" /><path d="M10.4 10.2v6.4M13.6 10.2v6.4" /></>,
  copy: <><rect x="8.4" y="8.4" width="11.6" height="11.6" rx="2.4" /><path d="M15.6 8.4v-2A2.4 2.4 0 0 0 13.2 4H6.4A2.4 2.4 0 0 0 4 6.4v6.8a2.4 2.4 0 0 0 2.4 2.4h2" /></>,
  repeat: <><path d="m17.6 4.4 2.4 2.4-2.4 2.4" /><path d="M4.4 11.6V10a3.2 3.2 0 0 1 3.2-3.2H20" /><path d="m6.4 19.6-2.4-2.4 2.4-2.4" /><path d="M19.6 12.4V14a3.2 3.2 0 0 1-3.2 3.2H4" /></>,
  history: <><path d="M4.5 12.2a7.6 7.6 0 1 0 2.5-5.6" /><path d="M4.1 4.4v4.3h4.3" /><path d="M12 8.3v4.2l3.1 1.9" /></>,
  chevronRight: <path d="m9.6 5.6 6.6 6.4-6.6 6.4" />,
  chevronLeft: <path d="m14.4 5.6-6.6 6.4 6.6 6.4" />,
  chevronDown: <path d="m5.6 9.4 6.4 6.2 6.4-6.2" />,
  more: <><circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none" /></>,
  person: <><circle cx="12" cy="8" r="3.8" /><path d="M4.8 20.4a7.2 7.2 0 0 1 14.4 0" /></>,
  list: <path d="M8.4 6.6h11.2M8.4 12h11.2M8.4 17.4h11.2M4.6 6.6h.01M4.6 12h.01M4.6 17.4h.01" />,
  globe: <><circle cx="12" cy="12" r="8.2" /><path d="M3.8 12h16.4M12 3.8c2.1 2.2 3.2 5.1 3.2 8.2s-1.1 6-3.2 8.2c-2.1-2.2-3.2-5.1-3.2-8.2s1.1-6 3.2-8.2Z" /></>,
  moon: <path d="M19.4 14.2A7.8 7.8 0 0 1 9.8 4.6a8.2 8.2 0 1 0 9.6 9.6Z" />,
  key: <><circle cx="8.2" cy="15.8" r="3.8" /><path d="m10.9 13.1 8-8M16.6 7.4l2 2M14.6 9.4l2 2" /></>,
  lock: <><rect x="5" y="10.4" width="14" height="10" rx="2.8" /><path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" /></>,
  download: <path d="M12 3.8v11.4M7.6 11.2 12 15.6l4.4-4.4M4.6 19.4h14.8" />,
  info: <><circle cx="12" cy="12" r="8.2" /><path d="M12 11v5.4" /><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none" /></>,
  warning: <><path d="M12 3.4 21.2 19.4H2.8Z" /><path d="M12 9.6v4.4" /><circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none" /></>,
  camera: <><path d="M3.6 8.8a2 2 0 0 1 2-2h1.9l1.3-2.1h6.4l1.3 2.1h1.9a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2Z" /><circle cx="12" cy="12.8" r="3.3" /></>,
  image: <><rect x="3.6" y="4.8" width="16.8" height="14.4" rx="2.6" /><circle cx="8.6" cy="9.6" r="1.7" /><path d="m4.4 17.4 4.8-4.6 3.3 3 3-2.6 4.1 4" /></>,
  note: <><rect x="4.6" y="3.6" width="14.8" height="16.8" rx="2.6" /><path d="M8.4 8.6h7.2M8.4 12h7.2M8.4 15.4h4" /></>,
  signOut: <><path d="M14.2 4.6H7a1.9 1.9 0 0 0-1.9 1.9v11a1.9 1.9 0 0 0 1.9 1.9h7.2" /><path d="m16.8 8.4 3.6 3.6-3.6 3.6M20.4 12H10.2" /></>,
  cloudSlash: <><path d="M7 18.2h10.2a3.6 3.6 0 0 0 .1-7.2 5.4 5.4 0 0 0-10.4.6A3.3 3.3 0 0 0 7 18.2Z" /><path d="M4 3.6l16 16.8" /></>,
  calculator: <><rect x="5.4" y="3.4" width="13.2" height="17.2" rx="2.6" /><path d="M8.6 7.6h6.8M9 12h.01M12 12h.01M15 12h.01M9 16.2h.01M12 16.2h.01M15 16.2h.01" /></>,
  shield: <path d="M12 3.6 5 6.2v5.5c0 4 2.9 7.5 7 8.7 4.1-1.2 7-4.7 7-8.7V6.2Z" />,
  /* ---- new: food, scanning, supplements ---- */
  barcode: <path d="M4.2 5.4v13.2M7 5.4v13.2M10.6 5.4v13.2M13 5.4v13.2M16.6 5.4v13.2M19.8 5.4v13.2M2.8 3.6h2.4M18.8 3.6h2.4M2.8 20.4h2.4M18.8 20.4h2.4" />,
  utensils: <><path d="M7.4 3.6v16.8M5 3.6v4.6a2.4 2.4 0 0 0 4.8 0V3.6" /><path d="M17.2 20.4V3.6c-2.2 1.2-3.4 3.6-3.4 6.8v3.4h3.4" /></>,
  bowl: <><path d="M3.6 11.2h16.8a8.4 8.4 0 0 1-16.8 0Z" /><path d="M9.4 20h5.2M9.2 8.2c0-1.6 1.4-1.6 1.4-3.2M13.4 8.2c0-1.6 1.4-1.6 1.4-3.2" /></>,
  leaf: <><path d="M5 19c0-8.4 5.6-14 15-14 0 9.4-5.6 15-14 15" /><path d="M5 19c3-3.8 6.2-6.6 10-8.6" /></>,
  pill: <><rect x="2.9" y="8.4" width="18.2" height="7.2" rx="3.6" transform="rotate(-40 12 12)" /><path d="m9.7 9.3 5 5.6" /></>,
  drop: <path d="M12 3.6c3.6 4.3 5.8 7.6 5.8 10.6a5.8 5.8 0 0 1-11.6 0c0-3 2.2-6.3 5.8-10.6Z" />,
  scan: <><path d="M3.6 8.4V6a2.4 2.4 0 0 1 2.4-2.4h2.4M15.6 3.6H18a2.4 2.4 0 0 1 2.4 2.4v2.4M20.4 15.6V18a2.4 2.4 0 0 1-2.4 2.4h-2.4M8.4 20.4H6A2.4 2.4 0 0 1 3.6 18v-2.4" /><path d="M7.8 12h8.4" /></>,
  book: <><path d="M4.6 5.2a1.6 1.6 0 0 1 1.6-1.6h12.6v14H6.2a1.6 1.6 0 0 0-1.6 1.6Z" /><path d="M4.6 18.8a1.6 1.6 0 0 0 1.6 1.6h12.6v-2.8" /></>,
  bookmark: <path d="M6.6 3.6h10.8v16.8L12 16.6l-5.4 3.8Z" />,
  dumbbell: <><rect x="5.9" y="7.9" width="3.2" height="8.2" rx="1.3" /><rect x="14.9" y="7.9" width="3.2" height="8.2" rx="1.3" /><path d="M9.1 12h5.8M3.6 9.9v4.2M20.4 9.9v4.2" /></>,
  /* ---- drinks ---- */
  glass: <><path d="M5.6 3.8h12.8l-1.7 15.1a1.8 1.8 0 0 1-1.8 1.6H9.1a1.8 1.8 0 0 1-1.8-1.6Z" /><path d="M6.5 9.4h11" /></>,
  bubbles: <><path d="M5.6 3.8h12.8l-1.7 15.1a1.8 1.8 0 0 1-1.8 1.6H9.1a1.8 1.8 0 0 1-1.8-1.6Z" /><circle cx="10.4" cy="14.6" r="1.1" /><circle cx="13.6" cy="11.4" r="0.9" /><circle cx="12.6" cy="16.6" r="0.7" /></>,
  cup: <><path d="M4.6 8.4h11.2v6.4a5 5 0 0 1-5 5h-1.2a5 5 0 0 1-5-5Z" /><path d="M15.8 10h1.6a2.4 2.4 0 0 1 0 4.8h-1.8" /><path d="M8 3.6c0 1.4 1.2 1.4 1.2 2.8M11.6 3.6c0 1.4 1.2 1.4 1.2 2.8" /></>,
  can: <><rect x="6.6" y="3.6" width="10.8" height="16.8" rx="2.4" /><path d="M6.6 7.4h10.8M6.6 16.6h10.8" /></>,
  juice: <><path d="M6.4 7.6h11.2l-1.4 11.4a1.8 1.8 0 0 1-1.8 1.6H9.6a1.8 1.8 0 0 1-1.8-1.6Z" /><path d="m13 7.6 1.8-4.2 2.6.6" /></>,
  beer: <><path d="M5.4 7.2h9.8v11.4a1.8 1.8 0 0 1-1.8 1.8H7.2a1.8 1.8 0 0 1-1.8-1.8Z" /><path d="M15.2 9.6h1.6a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2h-1.6" /><path d="M5.4 7.2a2.4 2.4 0 0 1 2.4-3.4 3 3 0 0 1 5.6.6 2 2 0 0 1 1.8 2.8" /><path d="M8.8 11v5.6M11.8 11v5.6" /></>,
  wine: <><path d="M7.6 3.6h8.8l.4 4.6a4.8 4.8 0 0 1-9.6 0Z" /><path d="M12 13v7.4M8.6 20.4h6.8" /></>,
  shot: <><path d="M6.8 5.6h10.4l-1.6 13.2a1.8 1.8 0 0 1-1.8 1.6h-3.6a1.8 1.8 0 0 1-1.8-1.6Z" /><path d="M7.6 12.2h8.8" /></>,
  arrowsCycle: <><path d="M19.2 9.4A7.6 7.6 0 0 0 5.6 7.8M4.8 14.6a7.6 7.6 0 0 0 13.6 1.6" /><path d="M5.2 3.8v4.4h4.4M18.8 20.2v-4.4h-4.4" /></>,
  clock2: <><circle cx="12" cy="12" r="8.2" /><path d="M12 7.6V12l2.8 1.8" /></>,
  bell: <><path d="M6.2 16.2V11a5.8 5.8 0 0 1 11.6 0v5.2l1.6 2H4.6Z" /><path d="M10 20.2a2.2 2.2 0 0 0 4 0" /></>,
}

export type IconName = keyof typeof P

export default function Icon({ name, size, className = '', style, label }: { name: IconName | string; size?: number; className?: string; style?: CSSProperties; label?: string }) {
  const d = P[name]
  if (!d) return null
  const s = size ? { width: size, height: size, ...style } : style
  return (
    <svg className={'icn ' + className} viewBox="0 0 24 24" aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label} focusable="false" style={s}>
      {d}
    </svg>
  )
}
