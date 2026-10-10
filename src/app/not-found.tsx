import Link from 'next/link'
import { headers } from 'next/headers'

// The 404 page, in the device's language and the app's look.
export default async function NotFound() {
  const de = ((await headers()).get('accept-language') ?? '').toLowerCase().startsWith('de')
  return (
    <div className="app">
      <div className="empty" style={{ marginTop: '28vh' }}>
        <b style={{ fontSize: 22 }}>{de ? 'Diese Seite gibt es nicht' : 'This page does not exist'}</b>
        <div className="small">{de ? 'Vielleicht ein alter Link. Zurück zu heute?' : 'Maybe an old link. Back to today?'}</div>
        <div style={{ marginTop: 16 }}>
          <Link href="/" className="btn primary sm">{de ? 'Zu Heute' : 'Go to Today'}</Link>
        </div>
      </div>
    </div>
  )
}
