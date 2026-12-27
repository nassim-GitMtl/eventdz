// Meeting-point helpers: a precise map query, directions and a safe organizer link.
export interface PlaceParts { meetingPoint?: string | null; address?: string | null; city?: string | null; wilaya?: string | null; mapsLink?: string | null }

const MAP_HOSTS = /(^|\.)(google\.[a-z]{2,3}(?:\.[a-z]{2})?|goo\.gl|openstreetmap\.org|waze\.com|apple\.com)$/i

/** Only https links to known map services are shown to members. */
export function safeMapsLink(link: string | null | undefined): string | null {
  if (!link) return null
  try {
    const url = new URL(link.trim())
    return url.protocol === 'https:' && MAP_HOSTS.test(url.hostname) ? url.href : null
  } catch { return null }
}

/** Coordinates written into a shared Maps link (…/@36.75,3.05,15z, ?q=36.75,3.05, !3d36.75!4d3.05). */
export function parseCoordinates(link: string | null | undefined): { lat: number; lng: number } | null {
  if (!link) return null
  const patterns = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i]
  for (const pattern of patterns) {
    const match = link.match(pattern)
    if (!match) continue
    const lat = Number(match[1]); const lng = Number(match[2])
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng }
  }
  return null
}

/** The most precise thing we know: exact coordinates, else the written place in Algeria. */
export function locationQuery(place: PlaceParts): string | null {
  const coordinates = parseCoordinates(safeMapsLink(place.mapsLink))
  if (coordinates) return `${coordinates.lat},${coordinates.lng}`
  const parts = [place.meetingPoint, place.address, place.city, place.city === place.wilaya ? null : place.wilaya]
    .map(part => part?.trim()).filter((part): part is string => !!part)
  return parts.length ? [...new Set(parts), 'Algérie'].join(', ') : null
}

export const directionsUrl = (query: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
export const mapEmbedUrl = (query: string) => `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=${/^-?\d/.test(query) ? 16 : 13}&output=embed`
