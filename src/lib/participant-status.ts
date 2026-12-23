import type { ParticipantStatus, PaymentStatus } from '../types'

export type StatusTone = 'success' | 'warning' | 'danger' | 'default'

const PARTICIPANT: Record<ParticipantStatus, [string, StatusTone]> = {
  pending: ['En attente de validation', 'warning'],
  approved: ['Accepté', 'success'],
  rejected: ['Refusé', 'danger'],
  waitlisted: ['Liste d’attente', 'default'],
  payment_pending: ['Paiement attendu', 'warning'],
  paid: ['Payé', 'success'],
  confirmed: ['Confirmé', 'success'],
  checked_in: ['Présent', 'success'],
  cancelled: ['Annulé', 'default'],
  refunded: ['Remboursé', 'default'],
  no_show: ['Absent', 'danger'],
}

const PAYMENT: Record<PaymentStatus, [string, StatusTone]> = {
  pending: ['Paiement en attente', 'warning'],
  proof_uploaded: ['Preuve à vérifier', 'warning'],
  confirmed: ['Paiement confirmé', 'success'],
  rejected: ['Preuve refusée', 'danger'],
  refunded: ['Remboursé', 'default'],
}

export function participantStatusLabel(status: string): { label: string; tone: StatusTone } {
  const [label, tone] = PARTICIPANT[status as ParticipantStatus] ?? ['Statut inconnu', 'default']
  return { label, tone }
}

export function paymentStatusLabel(status: string): { label: string; tone: StatusTone } {
  const [label, tone] = PAYMENT[status as PaymentStatus] ?? ['Paiement', 'default']
  return { label, tone }
}
