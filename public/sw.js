/* Iqra — service worker (v9)
 *
 * Navigation requests are network-first, so a fresh deploy is always what the learner gets when
 * online, with the cached app shell as the offline fallback. Static assets (hashed bundles, icons,
 * manifest, fonts) are served from cache immediately and refreshed in the background.
 * API calls (the separate Worker origin) are never touched.
 */
const CACHE = 'iqra-v19-startup-splash-r7'
const CORE = [
  '/',
  '/manifest.webmanifest',
  '/icons/iqra-192.png',
  '/icons/iqra-512.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/iqra-logo.png',
  '/iqra-logo-luminous.png',
  '/iqra-email-logo.png',
  '/favicon.svg',
  '/privacy',
  '/terms',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  let url
  try {
    url = new URL(req.url)
  } catch {
    return
  }
  // Only our own static origin; the Worker API and third-party sources stay untouched.
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    // Network-first for pages: fresh HTML online, cached shell offline.
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put('/', copy)).catch(() => undefined)
          }
          return res
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match('/').then((shell) => shell || Response.error())),
        ),
    )
    return
  }

  // Static cache: answer from cache at once, refresh the copy in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined)
          }
          return res
        })
        .catch(() => cached || Response.error())
      return cached || network
    }),
  )
})
