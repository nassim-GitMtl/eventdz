export const isUuid = (value: unknown) => typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)

export function parseTicket(value: string, eventId: string) {
  const text = value.trim()
  if (isUuid(text)) return text
  const parts = text.split(':')
  if (parts.length === 4 && parts[0] === 'eventdz' && parts[1] === 'ticket' && parts[2] === eventId && isUuid(parts[3])) return parts[3]
  throw new Error('Ce billet ne correspond pas à la sortie sélectionnée.')
}

export function isAllowedPushEndpoint(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash && value.length <= 2048 &&
      (url.hostname === 'fcm.googleapis.com' || url.hostname.endsWith('.push.services.mozilla.com') || url.hostname === 'web.push.apple.com' || url.hostname.endsWith('.notify.windows.com'))
  } catch { return false }
}

export function monitoringPage(path: string) {
  const clean = path.split(/[?#]/)[0]
  if (/^\/events\/[^/]+/.test(clean) && clean !== '/events/create') return '/events/[id]'
  if (/^\/(login|register|reset-password|auth)(\/|$)/.test(clean)) return '/auth'
  return ['/', '/explore', '/events/create', '/messages', '/notifications', '/profile', '/dashboard', '/admin', '/organizer-access'].find(route => clean === route || (route !== '/' && clean.startsWith(`${route}/`))) ?? '/other'
}
