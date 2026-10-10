// Which goals the rings show and in which colour: the user's choice (Settings, Rings), up to
// four rings. Colours are named swatches with a tuned value per theme (globals.css --rc-*), so
// a ring stays vivid on black and still reads on white.
import type { RingSpec } from '@/components/ActivityRings'
import type { User } from './types'

export const RING_METRICS = ['energy', 'protein', 'carbohydrate', 'fat', 'fibre', 'supplements'] as const
export type RingMetric = (typeof RING_METRICS)[number]
export const RING_COLORS = ['red', 'green', 'cyan', 'orange', 'yellow', 'purple', 'blue', 'pink', 'white'] as const
export type RingColor = (typeof RING_COLORS)[number]
export interface RingConf {
  metric: RingMetric
  color: RingColor
}
export const MAX_RINGS = 4
export const DEFAULT_RINGS: RingConf[] = [
  { metric: 'energy', color: 'red' },
  { metric: 'protein', color: 'green' },
  { metric: 'carbohydrate', color: 'cyan' },
]

export const ringColor = (c: RingColor) => `var(--rc-${c})`

export function userRings(user: User): RingConf[] {
  const r = user.settings.rings
  return r && r.length ? r.slice(0, MAX_RINGS) : DEFAULT_RINGS
}

export interface RingValues {
  values: Partial<Record<RingMetric, number>>
  targets: Partial<Record<RingMetric, number>>
}

export function ringSpecs(conf: RingConf[], day: RingValues | undefined): RingSpec[] {
  return conf.map((c) => ({ value: day?.values[c.metric], goal: day?.targets[c.metric], color: ringColor(c.color) }))
}
