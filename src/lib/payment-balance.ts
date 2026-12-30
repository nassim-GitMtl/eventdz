// Money arithmetic and copy for recorded payments. Mirrors the database rules in
// 202612300001_organizer_payments.sql; the database stays the source of truth.

export type MoneyEvent = { pricing_type: 'free' | 'paid' | 'deposit'; price: number; deposit_amount: number | null }

export type Balance = {
  /** What must be paid to confirm the place: the deposit, or the price. */
  required: number
  /** Full price plus active supplements. */
  priceTotal: number
  paid: number
  /** What is left on the full price, never below 0. */
  rest: number
  state: 'free' | 'unpaid' | 'partial' | 'covered'
}

export function paymentBalance(event: MoneyEvent, amountPaid: number | null, extrasTotal: number): Balance {
  const paid = Number(amountPaid ?? 0)
  if (event.pricing_type === 'free') return { required: 0, priceTotal: 0, paid, rest: 0, state: 'free' }
  const price = Number(event.price ?? 0)
  const required = event.pricing_type === 'deposit' ? Number(event.deposit_amount ?? 0) : price
  const priceTotal = price + Number(extrasTotal ?? 0)
  const rest = Math.max(0, priceTotal - paid)
  const state = paid >= required ? 'covered' : paid > 0 ? 'partial' : 'unpaid'
  return { required, priceTotal, paid, rest, state }
}

export function formatDA(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} DA`
}

export function balanceLine(b: Balance): string {
  if (b.rest === 0) return 'Payé'
  if (b.paid === 0) return `À payer ${formatDA(b.priceTotal)}`
  return `Payé ${formatDA(b.paid)} sur ${formatDA(b.priceTotal)} · reste ${formatDA(b.rest)}`
}

/** Whole dinars from what was typed: "5 000" → 5000, "2500,5" → 2500; null when empty or 0. */
export function parseAmount(input: string): number | null {
  const digits = input.split(/[,.]/)[0].replace(/\D/g, '')
  if (!digits) return null
  const value = Number(digits)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

export const RECORD_METHODS = ['cash', 'baridimob', 'ccp', 'bank_transfer'] as const
export type RecordMethod = (typeof RECORD_METHODS)[number]

export const METHOD_LABELS: Record<string, string> = {
  cash: 'Espèces', baridimob: 'BaridiMob', ccp: 'CCP', bank_transfer: 'Virement', free: 'Gratuit', stripe: 'Carte',
}

/** The outing's first method an organizer can record, else cash. */
export function defaultMethod(eventMethods: readonly string[]): RecordMethod {
  return (eventMethods.find(method => (RECORD_METHODS as readonly string[]).includes(method)) as RecordMethod | undefined) ?? 'cash'
}

const SCOPE_STATUSES = ['published', 'full', 'closed', 'completed']
const THIRTY_DAYS = 30 * 86_400_000

/** Outings whose money still matters: live, or ended less than 30 days ago. */
export function inMoneyScope(event: { status: string; end_date: string }, now: number): boolean {
  return SCOPE_STATUSES.includes(event.status) && Date.parse(event.end_date) > now - THIRTY_DAYS
}

export function reminderText(input: { firstName: string; title: string; dateLabel: string; rest: number; instructions: string | null }): string {
  const instructions = input.instructions?.trim()
  return `Bonjour ${input.firstName}, petit rappel pour « ${input.title} » (${input.dateLabel}) : il reste ${formatDA(input.rest)} à régler.${instructions ? ` ${instructions}` : ''} Merci !`
}

const REFUSALS: [string, string][] = [
  ['Reminder already sent recently', 'Déjà relancé il y a moins de 12 h'],
  ['Amount exceeds the rest', 'Le montant dépasse le reste à payer'],
  ['Free outing', 'Sortie gratuite : rien à encaisser'],
  ['Registration not accepted', 'Ce participant n’est pas accepté'],
  ['Extra already paid', 'Annulez d’abord un paiement : le membre a déjà payé plus que le nouveau total.'],
  ['Nothing left to pay', 'Rien à payer pour ce participant'],
  ['Outing closed for payments', 'Cette sortie est terminée depuis plus de 30 jours'],
  ['Only the organizer can manage payments', 'Seul l’organisateur peut gérer les paiements'],
  ['Invalid amount', 'Montant invalide'],
  ['Invalid label', 'Libellé invalide (1 à 80 caractères)'],
  ['Payment already cancelled', 'Ce paiement est déjà annulé'],
  ['Invalid payment method', 'Moyen de paiement invalide'],
  ['Payment not found', 'Paiement introuvable'],
  ['Extra not found', 'Supplément introuvable'],
]

export function paymentErrorMessage(error: unknown): string {
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : ''
  return REFUSALS.find(([text]) => message.includes(text))?.[1] ?? 'Une erreur est survenue. Réessayez.'
}
