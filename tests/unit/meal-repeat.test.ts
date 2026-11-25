import { describe, expect, it } from 'vitest'
import { mealSignature, repeatedMeal, signatureKey } from '@/lib/client/mealRepeat'

const e = (foodId: string, amount: number, unit = 'g') => ({ foodId, recipeId: null, name: foodId, amount, unit })

describe('repeated meal', () => {
  const bowl = [e('oats', 60), e('milk', 200, 'ml')]
  it('finds the same meal three days running, in any order', () => {
    expect(repeatedMeal(bowl, [[...bowl].reverse(), bowl], [])).toBe(mealSignature(bowl))
  })
  it('needs the same amounts on all three days', () => {
    expect(repeatedMeal(bowl, [bowl, [e('oats', 80), e('milk', 200, 'ml')]], [])).toBeNull()
  })
  it('needs both days before', () => {
    expect(repeatedMeal(bowl, [bowl, undefined], [])).toBeNull()
    expect(repeatedMeal(bowl, [bowl, []], [])).toBeNull()
  })
  it('stays quiet once a saved meal holds exactly that', () => {
    expect(repeatedMeal(bowl, [bowl, bowl], [bowl])).toBeNull()
  })
  it('ignores an empty meal and entries not sent yet', () => {
    expect(repeatedMeal([], [[], []], [])).toBeNull()
    expect(mealSignature([...bowl, { ...e('x', 1), pending: true }])).toBe(mealSignature(bowl))
  })
  it('keys are short and stable', () => {
    expect(signatureKey('a')).toBe(signatureKey('a'))
    expect(signatureKey('a')).not.toBe(signatureKey('b'))
  })
})
