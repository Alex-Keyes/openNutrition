import { describe, expect, it } from 'vitest'
import { offScores } from '@/modules/sources/off'

describe('allergens from Open Food Facts', () => {
  it('keeps the 14 declared allergens in English ids, traces apart, unknown tags out', () => {
    expect(offScores({ allergens_tags: ['en:milk', 'en:gluten', 'en:milk', 'fr:truc'], traces_tags: ['en:nuts', 'en:milk'] })).toEqual({ allergens: ['milk', 'gluten'], traces: ['nuts'] })
    expect(offScores({ allergens_tags: [] })).toEqual({})
  })
})
