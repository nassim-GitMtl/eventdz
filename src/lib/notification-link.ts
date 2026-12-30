export function notificationLink(data: Record<string, unknown> | null) {
  if (data?.admin_section === 'events' || data?.admin_section === 'organizers' || data?.admin_section === 'monitoring') return `/admin?tab=${data.admin_section}`
  if (data?.organizer_access === true) return '/organizer-access'
  const eventId = data?.event_id
  if (data?.manage === true && typeof eventId === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(eventId)) return `/dashboard/outings/${eventId}`
  if (data?.payment === true && typeof eventId === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(eventId)) return `/events/${eventId}/payment`
  if (data?.review === true && typeof eventId === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(eventId)) return `/events/${eventId}#avis`
  if (typeof eventId === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(eventId)) return `/events/${eventId}`
  if (typeof data?.chat_id === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(data.chat_id)) return `/messages?chat=${data.chat_id}`
  return null
}
