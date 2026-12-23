// Algeria keeps UTC+1 all year (no daylight saving since 1981), so event
// times are stored as instants and always read and written as Algiers time,
// whatever the visitor's or the server's own timezone.
const ALGIERS_OFFSET_MINUTES = 60
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/

/** A `datetime-local` value typed as Algiers time ("2026-12-04T11:30") to an ISO instant. */
export function fromAlgiersInput(value: string): string {
  if (!LOCAL_INPUT.test(value)) return value
  return new Date(`${value}:00+01:00`).toISOString()
}

/** A stored instant to the `datetime-local` value an organizer sees in Algiers. */
export function toAlgiersInput(iso: string | null | undefined): string {
  if (!iso) return ''
  if (LOCAL_INPUT.test(iso)) return iso
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return ''
  return new Date(time + ALGIERS_OFFSET_MINUTES * 60_000).toISOString().slice(0, 16)
}

/**
 * A Date whose local fields (getHours, getDate…) read as the Algiers wall
 * clock, for formatting libraries that only know the runtime's timezone.
 */
export function algiersWallClock(date: Date): Date {
  return new Date(date.getTime() + (ALGIERS_OFFSET_MINUTES + date.getTimezoneOffset()) * 60_000)
}

/** Now, as a `datetime-local` value in Algiers, for `min` attributes and checks. */
export function algiersInputNow(now = Date.now()): string {
  return toAlgiersInput(new Date(now).toISOString())
}
