self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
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
  event.waitUntil(self.clients.openWindow(url.href))
})
