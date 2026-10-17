// Send signed-out visitors of app screens to the sign-in page. This only checks that a session
// cookie exists; every API route verifies the session itself.
import { NextResponse, type NextRequest } from 'next/server'

const PUBLIC = ['/login', '/register', '/privacy', '/about', '/offline', '/share']

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next()
  if (req.cookies.has('on_session')) {
    // a brand new account goes to the setup survey before any app screen renders
    if (req.cookies.get('on_setup')?.value === '1' && pathname !== '/welcome') {
      const url = req.nextUrl.clone()
      url.pathname = '/welcome'
      url.search = ''
      return NextResponse.redirect(url)
    }
    return NextResponse.next()
  }
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + search)}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/((?!api|_next|icons|manifest.webmanifest|sw.js|favicon.ico|robots.txt).*)'],
}
