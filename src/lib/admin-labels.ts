// Labels and list rules for the admin screens. The database enforces the
// moderation rules (supabase/migrations/202612290001_admin_moderation.sql);
// these decide what the screens offer and how they read.

export type AdminTab = 'queue' | 'events' | 'users' | 'reports' | 'organizers' | 'logs' | 'settings' | 'monitoring'
export type AdminEventFilter = 'review' | 'upcoming' | 'ended' | 'cancelled' | 'rejected' | 'draft' | 'all'

export const MODERATION_REASON_MAX = 1000

export const ADMIN_EVENT_FILTERS: { key: AdminEventFilter; label: string }[] = [
  { key: 'review', label: 'À examiner' },
  { key: 'upcoming', label: 'À venir' },
  { key: 'ended', label: 'Terminées' },
  { key: 'cancelled', label: 'Annulées' },
  { key: 'rejected', label: 'Refusées ou retirées' },
  { key: 'draft', label: 'Brouillons' },
  { key: 'all', label: 'Toutes' },
]

const LIVE = ['published', 'full', 'closed']

export function adminEventQuery(filter: AdminEventFilter): {
  statuses: string[] | null
  ends: 'future' | 'past' | null
  order: { column: 'created_at' | 'start_date' | 'end_date'; ascending: boolean }
} {
  switch (filter) {
    case 'review': return { statuses: ['pending_approval'], ends: null, order: { column: 'created_at', ascending: true } }
    case 'upcoming': return { statuses: LIVE, ends: 'future', order: { column: 'start_date', ascending: true } }
    case 'ended': return { statuses: [...LIVE, 'completed'], ends: 'past', order: { column: 'end_date', ascending: false } }
    case 'cancelled': return { statuses: ['cancelled'], ends: null, order: { column: 'start_date', ascending: false } }
    case 'rejected': return { statuses: ['archived'], ends: null, order: { column: 'created_at', ascending: false } }
    case 'draft': return { statuses: ['draft'], ends: null, order: { column: 'created_at', ascending: false } }
    default: return { statuses: null, ends: null, order: { column: 'created_at', ascending: false } }
  }
}

const hasEnded = (endDate: string, now: number) => Date.parse(endDate) < now

/**
 * Organizers who remove their own outing also leave it archived, so an
 * archived outing reads as refused only when an admin gave a reason.
 */
export function eventStatusLabel(status: string, endDate: string, now: number, rejectionReason?: string | null): string {
  if ((LIVE.includes(status) || status === 'completed') && hasEnded(endDate, now)) return 'Terminée'
  switch (status) {
    case 'pending_approval': return 'À examiner'
    case 'published': return 'Publiée'
    case 'full': return 'Complète'
    case 'closed': return 'Inscriptions closes'
    case 'completed': return 'Terminée'
    case 'cancelled': return 'Annulée'
    case 'archived': return rejectionReason?.trim() ? 'Refusée' : 'Retirée'
    case 'draft': return 'Brouillon'
    default: return status
  }
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'user': return 'Membre'
    case 'organizer': return 'Organisateur'
    case 'verified_organizer': return 'Organisateur vérifié'
    case 'admin': return 'Administrateur'
    default: return role
  }
}

export function canCancelEvent(status: string, endDate: string, now: number): boolean {
  return status === 'published' && !hasEnded(endDate, now)
}

export function adminActionSentence(action: string, admin: string, target: string): string {
  switch (action) {
    case 'approve_event': return `${admin} a publié « ${target} »`
    case 'reject_event': return `${admin} a refusé « ${target} »`
    case 'cancel_event': return `${admin} a annulé « ${target} »`
    case 'feature_event': return `${admin} a changé la mise à la une de « ${target} »`
    case 'ban_user': return `${admin} a suspendu ${target}`
    case 'unban_user': return `${admin} a réactivé ${target}`
    case 'warn_user': return `${admin} a averti ${target}`
    case 'change_role': return `${admin} a changé le rôle de ${target}`
    case 'verify_organizer': return `${admin} a vérifié l’organisateur ${target}`
    case 'reject_organizer': return `${admin} a refusé la vérification de ${target}`
    case 'approve_organizer_access': return `${admin} a accepté la demande organisateur de ${target}`
    case 'reject_organizer_access': return `${admin} a refusé la demande organisateur de ${target}`
    default: return `${admin} · ${action.replace(/_/g, ' ')}`
  }
}

/** A case-insensitive LIKE pattern that matches the typed text literally. */
export function likePattern(query: string): string {
  const text = query.trim()
  if (!text) return ''
  return `%${text.replace(/[\\%_]/g, character => `\\${character}`)}%`
}

const REFUSALS: [string, string][] = [
  ['Administrator access required', 'Cette action est réservée aux administrateurs.'],
  ['A reason is required', 'Indiquez un motif.'],
  ['This event is not under review', 'Cette sortie n’est plus en attente d’examen.'],
  ['Only published events can be cancelled', 'Seule une sortie publiée peut être annulée.'],
  ['This event has already ended', 'Cette sortie est déjà terminée.'],
  ['Moderation reason is too long', 'Le motif ne peut pas dépasser 1000 caractères.'],
  ['Event not found', 'Sortie introuvable.'],
]

/** The database's moderation refusals, in French. */
export function moderationError(error: unknown): string {
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : ''
  return REFUSALS.find(([english]) => message.includes(english))?.[1] ?? 'L’action n’a pas abouti. Réessayez.'
}
