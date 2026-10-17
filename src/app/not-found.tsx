import Link from 'next/link'
import { headers } from 'next/headers'
import { translator } from '@/i18n'
import { pickLocale } from '@/i18n/locales'

// The 404 page, in the device's language and the app's look.
export default async function NotFound() {
  const t = translator(pickLocale((await headers()).get('accept-language')))
  return (
    <div className="app">
      <div className="empty" style={{ marginTop: '28vh' }}>
        <b style={{ fontSize: 22 }}>{t('notFound.title')}</b>
        <div className="small">{t('notFound.text')}</div>
        <div style={{ marginTop: 16 }}>
          <Link href="/" className="btn primary sm">{t('notFound.cta')}</Link>
        </div>
      </div>
    </div>
  )
}
