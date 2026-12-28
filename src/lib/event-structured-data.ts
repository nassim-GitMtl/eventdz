// What Google reads on an outing page (schema.org/Event as JSON-LD), so search
// results can show the outing's date, place and price.
// https://developers.google.com/search/docs/appearance/structured-data/event

export interface StructuredEventInput {
  id: string
  title: string
  description?: string | null
  short_description?: string | null
  start_date: string
  end_date: string
  status: string
  is_online?: boolean | null
  address?: string | null
  meeting_point?: string | null
  pricing_type: string
  price?: number | null
  max_participants?: number | null
  current_participants?: number | null
  created_at?: string | null
  city?: { name_fr?: string | null } | null
  wilaya?: { name_fr?: string | null } | null
  images?: { url: string; is_cover?: boolean | null; order_index?: number | null }[] | null
  organizer?: {
    full_name?: string | null
    username?: string | null
    organizer_profile?: { organization_name?: string | null } | null
  } | null
}

// Statuses a visitor can see; drafts and outings under review are never marked up.
const LISTED = new Set(['published', 'full', 'closed', 'completed', 'cancelled'])
const DESCRIPTION_MAX = 1000

/** An instant as Algiers time with its offset: Algeria stays at UTC+1 all year. */
export function algiersIso(value: string | null | undefined): string | null {
  if (!value) return null
  const time = Date.parse(value)
  if (!Number.isFinite(time)) return null
  return `${new Date(time + 3_600_000).toISOString().slice(0, 19)}+01:00`
}

function clean(text: string | null | undefined): string | undefined {
  const value = (text ?? '').replace(/\s+/g, ' ').trim()
  return value ? value.slice(0, DESCRIPTION_MAX) : undefined
}

export function eventStructuredData(event: StructuredEventInput, siteUrl: string, now = Date.now()) {
  if (!LISTED.has(event.status)) return null
  const startDate = algiersIso(event.start_date)
  if (!startDate) return null

  const base = siteUrl.replace(/\/+$/, '')
  const url = `${base}/events/${event.id}`
  const cancelled = event.status === 'cancelled'
  const ended = Date.parse(event.end_date) < now || event.status === 'completed'
  const city = event.city?.name_fr || undefined
  const wilaya = event.wilaya?.name_fr || undefined

  const location = event.is_online
    // The meeting link is only for participants: point Google at the page.
    ? { '@type': 'VirtualLocation', url }
    : {
        '@type': 'Place',
        name: clean(event.meeting_point) ?? city ?? wilaya ?? 'Algérie',
        address: {
          '@type': 'PostalAddress',
          ...(clean(event.address) ? { streetAddress: clean(event.address) } : {}),
          ...(city ? { addressLocality: city } : {}),
          ...(wilaya ? { addressRegion: wilaya } : {}),
          addressCountry: 'DZ',
        },
      }

  const images = [...(event.images ?? [])]
    .filter(image => /^https?:\/\//.test(image.url))
    .sort((a, b) => Number(!!b.is_cover) - Number(!!a.is_cover) || (a.order_index ?? 0) - (b.order_index ?? 0))
    .map(image => image.url)

  const free = event.pricing_type === 'free'
  const remaining = event.max_participants != null
    ? event.max_participants - (event.current_participants ?? 0)
    : null
  const soldOut = event.status === 'full' || event.status === 'closed' || (remaining != null && remaining <= 0)
  const validFrom = algiersIso(event.created_at)
  // Nothing to book once the outing is over or called off.
  const offers = cancelled || ended ? undefined : {
    '@type': 'Offer',
    url,
    price: free ? 0 : Number(event.price ?? 0),
    priceCurrency: 'DZD',
    availability: soldOut ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    ...(validFrom ? { validFrom } : {}),
  }

  const organizerName = clean(event.organizer?.organizer_profile?.organization_name) ?? clean(event.organizer?.full_name)
  const organizer = organizerName ? {
    '@type': event.organizer?.organizer_profile?.organization_name ? 'Organization' : 'Person',
    name: organizerName,
    ...(event.organizer?.username ? { url: `${base}/profile/${encodeURIComponent(event.organizer.username)}` } : {}),
  } : undefined

  const endDate = algiersIso(event.end_date)
  const description = clean(event.description) ?? clean(event.short_description)

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title.trim(),
    url,
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: cancelled ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: event.is_online
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    ...(free ? { isAccessibleForFree: true } : {}),
    ...(offers ? { offers } : {}),
    ...(organizer ? { organizer } : {}),
  }
}

/**
 * JSON for a <script type="application/ld+json"> tag. Escapes "<" so a title
 * containing "</script>" cannot close the tag and run as HTML.
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/** Who has been on a finished outing, for the participants row. */
export function attendedLabel(count: number | null | undefined): string {
  const n = Math.max(0, count ?? 0)
  if (n === 0) return 'Aucun participant'
  return n === 1 ? '1 personne y a participé' : `${n} personnes y ont participé`
}
