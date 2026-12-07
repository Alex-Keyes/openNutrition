// Drizzle applies a pending migration only when its `when` is newer than the last applied one, so the
// journal must be ascending and must not sit in the future: a later migration with an earlier value
// would be skipped silently by the migrator.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Journal = { entries: { idx: number; when: number; tag: string }[] }
const journal = JSON.parse(readFileSync(new URL('../../drizzle/meta/_journal.json', import.meta.url), 'utf8')) as Journal
const hanSql = readFileSync(new URL('../../drizzle/0019_search_text_han.sql', import.meta.url), 'utf8')

describe('migration journal', () => {
  it('is ascending and has no migration dated in the future', () => {
    const whens = journal.entries.map((e) => e.when)
    expect(whens).toEqual([...whens].sort((a, b) => a - b))
    expect(whens.at(-1)!).toBeLessThanOrEqual(Date.now())
  })
  it('keeps the Han range in 0019 equal to searchKey', () => {
    // U+F900 is the compatibility ideograph; U+8C48 is the same glyph but would also swallow Yi and Hangul.
    expect(hanSql).toContain('々㐀-䶿一-鿿\uF900-\uFAFF')
    expect(hanSql).not.toContain('\u8C48')
  })
})
