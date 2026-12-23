import test from 'node:test'
import assert from 'node:assert/strict'
import { participantStatusLabel, paymentStatusLabel } from '../src/lib/participant-status.ts'

test('organizers see French statuses, never database codes', () => {
  for (const status of ['pending', 'approved', 'rejected', 'waitlisted', 'payment_pending', 'paid', 'confirmed', 'checked_in', 'cancelled', 'refunded', 'no_show']) {
    assert.doesNotMatch(participantStatusLabel(status).label, /_|^[a-z]+$/)
  }
  assert.equal(paymentStatusLabel('proof_uploaded').label, 'Preuve à vérifier')
  assert.equal(participantStatusLabel('something_new').label, 'Statut inconnu')
})
