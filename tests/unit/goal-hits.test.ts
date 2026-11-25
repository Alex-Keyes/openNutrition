import { describe, expect, it } from 'vitest'
import { goalHits, goalMet } from '@/lib/goalHits'

describe('goal met', () => {
  it('a goal to reach counts from 95 %', () => {
    expect(goalMet('protein', 95, 100)).toBe(true)
    expect(goalMet('protein', 94, 100)).toBe(false)
  })
  it('a limit counts while it stays within 15 % over', () => {
    expect(goalMet('carbohydrate', 50, 200)).toBe(true)
    expect(goalMet('fat', 116, 100)).toBe(false)
  })
  it('energy counts within 15 % either side', () => {
    expect(goalMet('energy', 2000, 2000)).toBe(true)
    expect(goalMet('energy', 1600, 2000)).toBe(false)
    expect(goalMet('energy', 2400, 2000)).toBe(false)
  })
  it('no goal or no value says nothing', () => {
    expect(goalMet('protein', undefined, 100)).toBeNull()
    expect(goalMet('protein', 50, 0)).toBeNull()
  })
})

describe('goal hits', () => {
  const day = (date: string, protein: number | undefined, logged = true) => ({ date, logged, values: { protein }, targets: { protein: 100 } })
  it('counts finished, logged days in the period only', () => {
    const days = [day('2026-11-01', 120), day('2026-11-02', 50), day('2026-11-03', 100, false), day('2026-11-04', 130), day('2026-10-31', 200)]
    expect(goalHits(days, ['protein'], '2026-11-01', '2026-11-04')).toEqual([{ metric: 'protein', met: 1, days: 2 }])
  })
})
