/** The choices an organizer has for "pay before the event". */
export const PAYMENT_DEADLINES = [
  { hours: 24, label: '24 h avant' },
  { hours: 48, label: '48 h avant' },
  { hours: 72, label: '3 jours avant' },
  { hours: 168, label: '1 semaine avant' },
] as const

/** The instant payment is due, or null when members may pay any time up to the outing. */
export function paymentDeadline(startIso: string | null | undefined, hours: number | null | undefined): string | null {
  const start = startIso ? Date.parse(startIso) : NaN
  if (!hours || !Number.isFinite(start)) return null
  return new Date(start - hours * 3_600_000).toISOString()
}

/** "Jeu. 14 janv. 2027 · 16:00" in Algiers time (UTC+1 all year). */
export function deadlineLabel(iso: string): string {
  const wall = new Date(Date.parse(iso) + 3_600_000)
  if (!Number.isFinite(wall.getTime())) return ''
  const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(wall)
  const text = `${day} · ${String(wall.getUTCHours()).padStart(2, '0')}:${String(wall.getUTCMinutes()).padStart(2, '0')}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function deadlinePassed(startIso: string | null | undefined, hours: number | null | undefined, now: number): boolean {
  const due = paymentDeadline(startIso, hours)
  return !!due && Date.parse(due) <= now
}

/**
 * Whether new members can still sign up: once the payment deadline has gone,
 * only outings that also take cash on arrival stay open.
 */
export function registrationOpenForPayment(event: { start_date: string; payment_deadline_hours?: number | null; pricing_type: string; payment_methods?: string[] | null }, now: number): boolean {
  if (event.pricing_type === 'free') return true
  if (!deadlinePassed(event.start_date, event.payment_deadline_hours, now)) return true
  return !!event.payment_methods?.includes('cash')
}
