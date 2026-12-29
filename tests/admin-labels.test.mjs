import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ADMIN_EVENT_FILTERS, adminEventQuery, eventStatusLabel, roleLabel, canCancelEvent,
  adminActionSentence, likePattern, MODERATION_REASON_MAX, moderationError,
} from '../src/lib/admin-labels.ts'

const now = Date.parse('2027-01-10T12:00:00Z')
const future = '2027-01-11T12:00:00Z'
const past = '2027-01-09T12:00:00Z'

test('the outing filters come in review-first order with French labels', () => {
  assert.deepEqual(ADMIN_EVENT_FILTERS.map(f => [f.key, f.label]), [
    ['review', 'À examiner'], ['upcoming', 'À venir'], ['ended', 'Terminées'], ['cancelled', 'Annulées'],
    ['rejected', 'Refusées ou retirées'], ['draft', 'Brouillons'], ['all', 'Toutes'],
  ])
  assert.equal(MODERATION_REASON_MAX, 1000)
})

test('each filter maps to statuses, an end-date side and an order', () => {
  assert.deepEqual(adminEventQuery('review'), { statuses: ['pending_approval'], ends: null, order: { column: 'created_at', ascending: true } })
  assert.deepEqual(adminEventQuery('upcoming'), { statuses: ['published', 'full', 'closed'], ends: 'future', order: { column: 'start_date', ascending: true } })
  assert.deepEqual(adminEventQuery('ended'), { statuses: ['published', 'full', 'closed', 'completed'], ends: 'past', order: { column: 'end_date', ascending: false } })
  assert.deepEqual(adminEventQuery('cancelled'), { statuses: ['cancelled'], ends: null, order: { column: 'start_date', ascending: false } })
  assert.deepEqual(adminEventQuery('rejected'), { statuses: ['archived'], ends: null, order: { column: 'created_at', ascending: false } })
  assert.deepEqual(adminEventQuery('draft'), { statuses: ['draft'], ends: null, order: { column: 'created_at', ascending: false } })
  assert.deepEqual(adminEventQuery('all'), { statuses: null, ends: null, order: { column: 'created_at', ascending: false } })
})

test('statuses read in French, and an outing that is over reads as finished', () => {
  assert.equal(eventStatusLabel('pending_approval', future, now), 'À examiner')
  assert.equal(eventStatusLabel('published', future, now), 'Publiée')
  assert.equal(eventStatusLabel('full', future, now), 'Complète')
  assert.equal(eventStatusLabel('closed', future, now), 'Inscriptions closes')
  for (const status of ['published', 'full', 'closed', 'completed']) assert.equal(eventStatusLabel(status, past, now), 'Terminée', status)
  assert.equal(eventStatusLabel('cancelled', future, now), 'Annulée')
  assert.equal(eventStatusLabel('draft', future, now), 'Brouillon')
  assert.equal(eventStatusLabel('mystery', future, now), 'mystery')
})

test('roles read in French', () => {
  assert.deepEqual(['user', 'organizer', 'verified_organizer', 'admin', 'other'].map(roleLabel),
    ['Membre', 'Organisateur', 'Organisateur vérifié', 'Administrateur', 'other'])
})

test('only a published outing that has not ended can be cancelled', () => {
  assert.equal(canCancelEvent('published', future, now), true)
  assert.equal(canCancelEvent('published', past, now), false)
  assert.equal(canCancelEvent('pending_approval', future, now), false)
  assert.equal(canCancelEvent('cancelled', future, now), false)
})

test('the activity log reads as sentences', () => {
  assert.equal(adminActionSentence('approve_event', 'Nassim', 'Randonnée'), 'Nassim a publié « Randonnée »')
  assert.equal(adminActionSentence('reject_event', 'Nassim', 'Randonnée'), 'Nassim a refusé « Randonnée »')
  assert.equal(adminActionSentence('cancel_event', 'Nassim', 'Randonnée'), 'Nassim a annulé « Randonnée »')
  assert.equal(adminActionSentence('feature_event', 'Nassim', 'Randonnée'), 'Nassim a changé la mise à la une de « Randonnée »')
  assert.equal(adminActionSentence('ban_user', 'Nassim', 'Samir'), 'Nassim a suspendu Samir')
  assert.equal(adminActionSentence('unban_user', 'Nassim', 'Samir'), 'Nassim a réactivé Samir')
  assert.equal(adminActionSentence('warn_user', 'Nassim', 'Samir'), 'Nassim a averti Samir')
  assert.equal(adminActionSentence('change_role', 'Nassim', 'Samir'), 'Nassim a changé le rôle de Samir')
  assert.equal(adminActionSentence('verify_organizer', 'Nassim', 'Samir'), 'Nassim a vérifié l’organisateur Samir')
  assert.equal(adminActionSentence('reject_organizer', 'Nassim', 'Samir'), 'Nassim a refusé la vérification de Samir')
  assert.equal(adminActionSentence('approve_organizer_access', 'Nassim', 'Samir'), 'Nassim a accepté la demande organisateur de Samir')
  assert.equal(adminActionSentence('reject_organizer_access', 'Nassim', 'Samir'), 'Nassim a refusé la demande organisateur de Samir')
  assert.equal(adminActionSentence('invite_user', 'Nassim', 'x@y.dz'), 'Nassim · invite user')
})

test('search text is matched literally', () => {
  assert.equal(likePattern('  Djurdjura '), '%Djurdjura%')
  assert.equal(likePattern('50%_off,now'), '%50\\%\\_off,now%')
  assert.equal(likePattern('a\\b'), '%a\\\\b%')
  assert.equal(likePattern('   '), '')
})

test('database refusals read in French', () => {
  const said = message => moderationError({ message })
  assert.equal(said('Administrator access required'), 'Cette action est réservée aux administrateurs.')
  assert.equal(said('A reason is required'), 'Indiquez un motif.')
  assert.equal(said('This event is not under review'), 'Cette sortie n’est plus en attente d’examen.')
  assert.equal(said('Only published events can be cancelled'), 'Seule une sortie publiée peut être annulée.')
  assert.equal(said('This event has already ended'), 'Cette sortie est déjà terminée.')
  assert.equal(said('Moderation reason is too long'), 'Le motif ne peut pas dépasser 1000 caractères.')
  assert.equal(said('Event not found'), 'Sortie introuvable.')
  assert.equal(said('connection reset'), 'L’action n’a pas abouti. Réessayez.')
  assert.equal(moderationError(null), 'L’action n’a pas abouti. Réessayez.')
})

test('an archived outing reads as refused only when an admin gave a reason; otherwise the organizer withdrew it', () => {
  assert.equal(eventStatusLabel('archived', future, now, 'Photos manquantes'), 'Refusée')
  assert.equal(eventStatusLabel('archived', future, now, null), 'Retirée')
  assert.equal(eventStatusLabel('archived', future, now), 'Retirée')
  assert.equal(ADMIN_EVENT_FILTERS.find(f => f.key === 'rejected').label, 'Refusées ou retirées')
})
