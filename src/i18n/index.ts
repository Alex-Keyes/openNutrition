import en, { type MessageKey } from './en'
import de from './de'

export type Locale = 'en' | 'de'
export const LOCALES: { id: Locale; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'de', name: 'Deutsch' },
]
const dicts: Record<Locale, Record<MessageKey, string>> = { en, de }

export type T = (key: MessageKey, vars?: Record<string, string | number>) => string

export function translator(locale: string): T {
  const d = dicts[(locale as Locale) in dicts ? (locale as Locale) : 'en']
  return (key, vars) => {
    let s = d[key] ?? en[key] ?? key
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
    return s
  }
}

export type { MessageKey }
