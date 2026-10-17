// USDA names are written for a database, not a phone screen: "Chicken, broilers or fryers, breast,
// skinless, boneless, meat only, raw". Lists show a tidier version; the food sheet keeps the full,
// official name so nothing is hidden.
const NOISE: RegExp[] = [
  /\bbroilers? or fryers?\b/gi,
  /\bmeat only\b/gi,
  /\bNFS\b/g,
  /\bNS as to [^,]*/gi,
  /\(Alaska Native\)/gi,
  /\bprepared from recipe\b/gi,
  /\bready-to-eat\b/gi,
  /\bcommercially prepared\b/gi,
  /\bwithout salt\b/gi,
]

export function tidyName(name: string): string {
  let s = name
  for (const re of NOISE) s = s.replace(re, '')
  s = s
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .join(', ')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return s || name
}
