/** Lowercase, strip accents and punctuation, collapse whitespace, keep Han: the form stored in search_text. */
export function searchKey(...parts: (string | null | undefined)[]): string {
  return parts
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    // đ has no accent to strip under NFD, so it would be dropped as punctuation ("đậu" -> " au")
    .replace(/đ/g, 'd')
    // Han is kept: CJK names carry no separators, so dropping them left the key empty and gave every Chinese name the same (useless) key.
    .replace(/[^\p{Script=Han}a-z0-9%.,+ ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Name + brand key for duplicate detection: punctuation-free, word-sorted. */
export function dedupeKey(name: string, brand: string | null | undefined): string {
  return searchKey(brand, name).split(' ').filter(Boolean).sort().join(' ')
}
