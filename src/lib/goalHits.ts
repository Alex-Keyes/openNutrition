// "Goal met on 18 of 26 days", for each goal on the rings, over the period Insights shows. Only
// finished days that were logged and had that goal count: today is not over yet, and a day with
// nothing logged says nothing about the goal.
//
// What "met" means follows the heatmap (components/Heatmap.tsx): a goal to reach (protein, fibre,
// water, supplements) is met from 95 %; a limit (fat, carbohydrate) while it stays within 15 % over;
// energy, which most people aim at rather than stay under, within 15 % either side.

export type GoalMetric = 'energy' | 'protein' | 'carbohydrate' | 'fat' | 'fibre' | 'water' | 'supplements'

export function goalMet(metric: GoalMetric, value: number | undefined, goal: number | undefined): boolean | null {
  if (!goal || goal <= 0 || value === undefined) return null
  const r = value / goal
  if (metric === 'energy') return r >= 0.85 && r <= 1.15
  if (metric === 'fat' || metric === 'carbohydrate') return r <= 1.15
  return r >= 0.95
}

export interface GoalDay {
  date: string
  logged: boolean
  values: Partial<Record<GoalMetric, number>>
  targets: Partial<Record<GoalMetric, number>>
}

export function goalHits(days: readonly GoalDay[], metrics: readonly GoalMetric[], from: string, today: string): { metric: GoalMetric; met: number; days: number }[] {
  const span = days.filter((d) => d.logged && d.date >= from && d.date < today)
  return metrics.map((metric) => {
    let met = 0
    let n = 0
    for (const d of span) {
      const m = goalMet(metric, d.values[metric], d.targets[metric])
      if (m === null) continue
      n++
      if (m) met++
    }
    return { metric, met, days: n }
  })
}
