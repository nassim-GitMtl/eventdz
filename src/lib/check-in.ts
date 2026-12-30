/**
 * When an organizer may mark a member present. Mirrors the database rules
 * (guard_event_participation, guard_ticket_token, check_in_ticket) so the
 * dashboard never offers a "Présent" the database will refuse.
 */

export type CheckInBlock = 'not_accepted' | 'not_published' | 'ended' | 'unpaid' | 'too_early'

type CheckInEvent = { status: string; start_date: string; end_date: string; pricing_type: string }
type CheckInRegistration = { status: string; payment_status: string | null }

const OPENS_BEFORE_START_MS = 12 * 3_600_000

/** The instant check-in opens: 12 hours before the outing starts. */
export function checkInOpensAt(startIso: string): string {
  return new Date(Date.parse(startIso) - OPENS_BEFORE_START_MS).toISOString()
}

/**
 * Why this member cannot be marked present now, or null when they can.
 * An unpaid registration is reported before "too early": it is the one the organizer can act on.
 */
export function checkInBlock(event: CheckInEvent, registration: CheckInRegistration, now: number): CheckInBlock | null {
  if (!['approved', 'paid', 'confirmed'].includes(registration.status)) return 'not_accepted'
  if (event.status !== 'published') return 'not_published'
  if (Date.parse(event.end_date) < now) return 'ended'
  if (event.pricing_type !== 'free' && registration.payment_status !== 'confirmed') return 'unpaid'
  if (Date.parse(event.start_date) - OPENS_BEFORE_START_MS > now) return 'too_early'
  return null
}

const REFUSALS: [RegExp, string][] = [
  [/Ticket is not eligible for check-in/i, 'Ce billet ne peut pas encore être validé : le pointage ouvre 12 heures avant le départ, et pour une sortie payante une fois le paiement confirmé.'],
  [/Check-in is not open for this event/i, 'Le pointage ouvre 12 heures avant le départ de la sortie.'],
  [/Ticket not valid for this event/i, 'Ce billet ne correspond pas à cette sortie.'],
  [/Only approved participants can check in/i, 'Seuls les participants acceptés peuvent être pointés.'],
]

/** A check-in refusal in French; anything unexpected gets the generic message. */
export function checkInErrorMessage(error: unknown): string {
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : ''
  return REFUSALS.find(([pattern]) => pattern.test(message))?.[1] ?? 'Une erreur est survenue. Réessayez.'
}
