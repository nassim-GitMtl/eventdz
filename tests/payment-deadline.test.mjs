import test from 'node:test'
import assert from 'node:assert/strict'
import { paymentDeadline, deadlineLabel, deadlinePassed, registrationOpenForPayment } from '../src/lib/payment-deadline.ts'

const start = '2027-01-16T15:00:00.000Z' // 16:00 in Algiers

test('the deadline is counted back from the start', () => {
  assert.equal(paymentDeadline(start, 48), '2027-01-14T15:00:00.000Z')
  assert.equal(paymentDeadline(start, null), null)
  assert.equal(paymentDeadline('', 24), null)
  assert.equal(deadlineLabel('2027-01-14T15:00:00.000Z'), 'Jeu. 14 janv. 2027 · 16:00')
})

test('after the deadline, paid outings close unless cash on arrival is accepted', () => {
  const before = Date.parse('2027-01-14T14:59:00Z'), after = Date.parse('2027-01-14T15:00:00Z')
  assert.equal(deadlinePassed(start, 48, before), false)
  assert.equal(deadlinePassed(start, 48, after), true)
  const transfer = { start_date: start, payment_deadline_hours: 48, pricing_type: 'paid', payment_methods: ['ccp'] }
  assert.equal(registrationOpenForPayment(transfer, before), true)
  assert.equal(registrationOpenForPayment(transfer, after), false)
  assert.equal(registrationOpenForPayment({ ...transfer, payment_methods: ['ccp', 'cash'] }, after), true)
  assert.equal(registrationOpenForPayment({ ...transfer, pricing_type: 'free' }, after), true)
  assert.equal(registrationOpenForPayment({ ...transfer, payment_deadline_hours: null }, after), true)
})

test('payment reminders open the payment page', async () => {
  const { notificationLink } = await import('../src/lib/notification-link.ts')
  const id = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d'
  assert.equal(notificationLink({ event_id: id, payment: true }), `/events/${id}/payment`)
  assert.equal(notificationLink({ event_id: id }), `/events/${id}`)
  assert.equal(notificationLink({ event_id: id, review: true }), `/events/${id}#avis`, 'review requests open the review section')
})
