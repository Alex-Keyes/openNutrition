import { describe, expect, it } from 'vitest'
import en from '@/i18n/en'
import de from '@/i18n/de'
import { translator } from '@/i18n'

describe('translations', () => {
  it('German defines every English key, none empty', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort())
    for (const [k, v] of Object.entries(de)) expect(v.trim(), k).not.toBe('')
  })
  it('keeps the same placeholders in both languages', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(vars(de[k]), k).toBe(vars(en[k]))
  })
  it('interpolates and falls back to English for unknown locales', () => {
    expect(translator('de')('add.logged', { name: 'Hafer' })).toBe('Hafer eingetragen')
    expect(translator('xx')('common.save')).toBe('Save')
  })
  it('uses no em dashes in UI copy', () => {
    for (const [k, v] of [...Object.entries(en), ...Object.entries(de)]) expect(v.includes('—'), k).toBe(false)
  })
})
