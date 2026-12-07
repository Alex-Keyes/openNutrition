// The AI prompts must ask for the user's language: without a zh-Hans entry, a Chinese user's
// photo analysis would come back in English.
import { describe, expect, it } from 'vitest'
import { describePrompt } from '@/modules/ai/describe'
import { promptFor } from '@/modules/ai/schema'

describe('AI prompts in Simplified Chinese', () => {
  it('asks for Simplified Chinese labels and notes', () => {
    expect(describePrompt('一个蛋', 'zh-Hans')).toContain('Simplified Chinese')
    expect(promptFor('zh-Hans')).toContain('Simplified Chinese')
  })
})
