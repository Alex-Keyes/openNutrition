// openNutrition service worker.
//  - static build assets: cache first (they are content-hashed)
//  - pages: network first, falling back to the cached page or /offline
//  - read-only API GETs used by the main screens: network first, cached copy when offline,
//    so the last-seen day stays readable without a connection
// Writes are never queued: the UI says that changes need a connection.
const VERSION = 'on-v1'
const STATIC = `${VERSION}-static`
const PAGES = `${VERSION}-pages`
const API = `${VERSION}-api`
const READABLE_API = [/^\/api\/v1\/diary\/\d{4}-\d{2}-\d{2}$/, /^\/api\/v1\/me$/, /^\/api\/v1\/me\/targets/, /^\/api\/v1\/stack/, /^\/api\/v1\/analytics\/history/, /^\/api\/v1\/foods\/recent$/, /^\/api\/v1\/favourites$/]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(['/offline', '/icons/icon-192.png'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

async function networkFirst(req, cacheName, fallback) {
  const cache = await caches.open(cacheName)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone())
    return res
  } catch {
    const hit = await cache.match(req)
    if (hit) return hit
    if (fallback) return (await caches.match(fallback)) ?? Response.error()
    return new Response(JSON.stringify({ error: { code: 'offline', message: 'offline' } }), { status: 503, headers: { 'content-type': 'application/json' } })
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.open(STATIC).then(async (c) => (await c.match(req)) ?? fetch(req).then((res) => (res.ok && c.put(req, res.clone()), res))))
    return
  }
  if (url.pathname.startsWith('/api/')) {
    if (READABLE_API.some((r) => r.test(url.pathname))) e.respondWith(networkFirst(req, API))
    return
  }
  if (req.mode === 'navigate') e.respondWith(networkFirst(req, PAGES, '/offline'))
})
