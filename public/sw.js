// EventDZ service worker: offline fallback, static asset cache and Web Push.
// Pages and API responses are never cached: they can contain private data.
const VERSION = 'eventdz-v3'
const STATIC_CACHE = `${VERSION}-static`
const OFFLINE_URL = '/trip-kit/index.html'
const PRECACHE = [OFFLINE_URL, '/icons/icon-192x192.png', '/icons/icon-96x96.png', '/manifest.json']

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .catch(() => { /* Push keeps working even if precaching fails. */ })
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith('eventdz-') && !name.startsWith(VERSION)).map(name => caches.delete(name)))
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})

// Content-hashed build output and icons never change for a given URL.
const isImmutableAsset = url => url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (url.pathname === OFFLINE_URL) {
    event.respondWith(caches.match(OFFLINE_URL).then(hit => hit || fetch(request)))
    return
  }
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const preloaded = await event.preloadResponse
        return preloaded || await fetch(request)
      } catch {
        const offline = await caches.match(OFFLINE_URL)
        return offline || Response.error()
      }
    })())
    return
  }

  if (isImmutableAsset(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) {
        const copy = response.clone()
        event.waitUntil(caches.open(STATIC_CACHE).then(cache => cache.put(request, copy)))
      }
      return response
    })())
  }
})

self.addEventListener('push', event => {
  let payload
  try { payload = event.data.json() } catch { payload = {} }
  let url = '/notifications'
  try {
    const destination = new URL(payload.url, self.location.origin)
    if (destination.origin === self.location.origin) url = destination.pathname + destination.search
  } catch {}
  event.waitUntil(self.registration.showNotification('EventDZ', {
    body: 'Une nouvelle notification vous attend dans votre espace.',
    icon: '/icons/icon-192x192.png', badge: '/icons/icon-96x96.png',
    tag: typeof payload.id === 'string' ? payload.id : 'eventdz', data: { url },
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/notifications', self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil((async () => {
    // Reuse an open EventDZ window instead of stacking new ones.
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find(client => new URL(client.url).origin === url.origin)
    if (existing) {
      await existing.focus()
      return existing.navigate(url.href)
    }
    return self.clients.openWindow(url.href)
  })())
})
