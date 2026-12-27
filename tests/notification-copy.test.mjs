import test from 'node:test'
import assert from 'node:assert/strict'
import { notificationCopy } from '../src/lib/notification-copy.ts'

test('announcements carry the organizer title and message, not the raw type', () => {
  const copy = notificationCopy('organizer_announcement', { event_title: 'Randonnée Chréa', title: 'Départ avancé', content: 'Rendez-vous à 7h au parking.' })
  assert.equal(copy.title, 'Départ avancé')
  assert.match(copy.body, /Randonnée Chréa/)
  assert.match(copy.body, /Rendez-vous à 7h/)
})

test('admin warnings and rejections show the written reason', () => {
  assert.equal(notificationCopy('admin_warning', { reason: 'Langage inapproprié' }).body, 'Langage inapproprié')
  assert.match(notificationCopy('join_request_rejected', { event_title: 'Plage', reason: 'Complet' }).body, /Motif : Complet/)
  assert.match(notificationCopy('organizer_access_reviewed', { reason: 'Pièce manquante' }).body, /Pièce manquante/)
})

test('every type has a readable title and long text is clipped', () => {
  for (const type of ['join_request_approved', 'event_cancelled', 'event_approved', 'review_request', 'unknown_type']) {
    assert.doesNotMatch(notificationCopy(type, {}).title, /_/)
  }
  assert.ok(notificationCopy('admin_warning', { reason: 'x'.repeat(1000) }).body.length <= 220)
})

test('urgent announcements say so in the title', () => {
  const copy = notificationCopy('urgent_announcement', { event_title: 'Santa Cruz', title: 'Nouveau lieu', content: 'Rendez-vous au parking du port.' })
  assert.equal(copy.title, 'Urgent · Nouveau lieu')
  assert.equal(copy.body, 'Santa Cruz · Rendez-vous au parking du port.')
})
