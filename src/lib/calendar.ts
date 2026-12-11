interface CalendarEvent {
  id: string
  title: string
  description: string
  start_date: string
  end_date: string
  is_online?: boolean
  address?: string | null
  meeting_point?: string | null
  online_link?: string | null
  wilaya?: { name_fr: string } | null
  city?: { name_fr: string } | null
}

const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
const timestamp = (value: string | Date) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')

// RFC 5545 folds content lines at 75 octets without splitting UTF-8 characters.
function foldLine(line: string) {
  const encoder = new TextEncoder()
  let bytes = 0
  let result = ''
  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > 75) { result += '\r\n '; bytes = 1 }
    result += character
    bytes += size
  }
  return result
}

export function buildEventCalendar(event: CalendarEvent, origin: string, now: Date = new Date()) {
  const start = new Date(event.start_date)
  const end = new Date(event.end_date)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) throw new Error('Dates de l’événement invalides.')
  const base = new URL(origin)
  if (!['https:', 'http:'].includes(base.protocol)) throw new Error('Adresse de l’événement invalide.')
  const url = new URL(`/events/${encodeURIComponent(event.id)}`, base.origin).href
  const location = event.is_online ? event.online_link || 'En ligne' : [event.meeting_point, event.address, event.city?.name_fr, event.wilaya?.name_fr].filter(Boolean).join(', ')
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventDZ//Event calendar//FR', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${encodeURIComponent(event.id)}@eventdz`, `DTSTAMP:${timestamp(now)}`,
    `DTSTART:${timestamp(start)}`, `DTEND:${timestamp(end)}`, `SUMMARY:${escapeText(event.title)}`,
    `DESCRIPTION:${escapeText(`${event.description}\n\n${url}`)}`, `LOCATION:${escapeText(location)}`,
    `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
