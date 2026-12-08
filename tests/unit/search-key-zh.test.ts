// Search keys for Chinese names: Han used to count as punctuation, so every Chinese name folded to
// an empty key and no Chinese search could match anything.
import { describe, expect, it } from 'vitest'
import { dedupeKey, searchKey } from '@/modules/foods/text'
import { chineseFor, englishFor } from '@/modules/foods/terms'

describe('search keys with Han', () => {
  it('keeps Chinese names instead of folding them away', () => {
    expect(searchKey('鸡胸肉')).toBe('鸡胸肉')
    expect(searchKey('番茄 炒蛋')).toBe('番茄 炒蛋')
    // CJK extension B+ is Han too; the old BMP-only range dropped it.
    expect(searchKey('𠮷野家')).toBe('𠮷野家')
    expect(searchKey('鸡𠮷')).toBe('鸡𠮷')
    // punctuation still separates, and the other folds still apply
    expect(searchKey('鸡胸肉，去皮')).toBe('鸡胸肉 去皮')
    expect(searchKey('Müsli')).toBe('musli')
    expect(searchKey('Đậu phụ')).toBe('dau phu')
  })

  it('tells two Chinese names apart, where every Chinese name used to share one empty key', () => {
    expect(dedupeKey('番茄', null)).toBe('番茄')
    expect(dedupeKey('番茄', null)).not.toBe(dedupeKey('鸡蛋', null))
  })

  it('reads a run of Han into English words, longest word first', () => {
    expect(chineseFor('鸡胸肉')).toEqual(['chicken breast'])
    expect(chineseFor('番茄炒饭')).toEqual(['tomato', 'rice fried'])
    expect(chineseFor('糙米饭')).toContain('rice brown')
    expect(chineseFor('西兰花')).toEqual(['broccoli'])
    // the words apply to Chinese searches only, like the Vietnamese table
    expect(englishFor('鸡胸肉', 'zh-Hans')).toEqual(['chicken breast'])
    expect(englishFor('鸡胸肉', 'en')).toEqual([])
  })
})
