import test from 'node:test'
import assert from 'node:assert/strict'
import { eventStepErrors, firstInvalidStep, carryOverFromEvent } from '../src/lib/event-draft.ts'

const base = {
  title: 'Randonnée Chréa', category_id: 1, description: 'Boucle de 12 km', images: [], existing_images: [], social_links: [],
  is_public: true, language: 'fr', start_date: '2027-03-06T08:00', end_date: '2027-03-06T16:00', is_recurring: false, recurrence_rule: '',
  agenda: [], wilaya_id: 9, city_id: null, address: '', meeting_point: '', maps_link: '', is_online: false, online_link: '',
  pricing_type: 'free', price: 0, deposit_amount: 0, payment_methods: ['free'], payment_instructions: '', max_participants: null,
  waitlist_enabled: false, min_age: null, max_age: null, gender_restriction: 'any', is_family_friendly: false, is_women_only: false,
  requires_approval: false, requires_emergency_contact: false, what_to_bring: '', rules: '', cancellation_policy: '', safety_notes: '', what_is_included: '',
}
const now = Date.parse('2027-03-01T12:00:00Z')

test('a complete event passes every step', () => {
  assert.equal(firstInvalidStep(base, now), null)
})

test('dates must be in the future, in Algiers time, and end after start', () => {
  assert.match(eventStepErrors(1, { ...base, start_date: '2027-03-01T12:30' }, now).start_date, /futur/)
  assert.equal(eventStepErrors(1, { ...base, start_date: '2027-03-01T13:30', end_date: '2027-03-01T14:00' }, now).start_date, undefined)
  assert.match(eventStepErrors(1, { ...base, end_date: base.start_date }, now).end_date, /après/)
})

test('paid events need a price, a valid deposit and a payment method', () => {
  const errors = eventStepErrors(3, { ...base, pricing_type: 'deposit', price: 0, deposit_amount: 500, payment_methods: ['free'] }, now)
  assert.ok(errors.price && errors.deposit_amount && errors.payment_methods)
  assert.deepEqual(eventStepErrors(3, { ...base, pricing_type: 'paid', price: 1500, payment_methods: ['baridimob'] }, now), {})
  assert.ok(eventStepErrors(3, { ...base, max_participants: 0 }, now).max_participants)
})

test('publishing jumps to the first step that needs attention', () => {
  assert.equal(firstInvalidStep({ ...base, wilaya_id: null, price: 0, pricing_type: 'paid' }, now).step, 2)
  assert.match(eventStepErrors(2, { ...base, is_online: true, online_link: 'meet.google.com/x' }, now).online_link, /https/)
})

test('a second event keeps the departure, socials, prices and rules but not the title or dates', () => {
  const previous = { ...base, id: 'x', title: 'Ancienne sortie', start_date: '2026-01-01T08:00:00Z', meeting_point: 'Gare de Blida', address: null,
    social_links: ['https://instagram.com/club'], pricing_type: 'paid', price: 1500, payment_methods: ['baridimob'], rules: 'Chaussures de marche', images: [{ url: 'a' }] }
  const carried = carryOverFromEvent(previous)
  assert.equal(carried.meeting_point, 'Gare de Blida')
  assert.equal(carried.address, '')
  assert.deepEqual(carried.social_links, ['https://instagram.com/club'])
  assert.equal(carried.price, 1500)
  assert.equal(carried.rules, 'Chaussures de marche')
  for (const field of ['title', 'description', 'start_date', 'end_date', 'images', 'agenda', 'id']) assert.equal(field in carried, false)
})

test('a repeat outing keeps the original duration from its new start', async () => {
  const { shiftedDates, durationLabel } = await import('../src/lib/event-draft.ts')
  const dates = shiftedDates('2026-12-04T07:00:00Z', '2026-12-04T15:30:00Z', '2027-01-10T08:00:00Z')
  assert.deepEqual(dates, { start_date: '2027-01-10T08:00:00.000Z', end_date: '2027-01-10T16:30:00.000Z' })
  assert.equal(durationLabel('2026-12-04T07:00:00Z', '2026-12-04T15:30:00Z'), '8 h 30 min')
  assert.equal(durationLabel('2026-12-04T07:00:00Z', '2026-12-06T11:00:00Z'), '2 j 4 h')
  assert.equal(durationLabel('2026-12-04T07:00:00Z', '2026-12-04T07:45:00Z'), '45 min')
  assert.throws(() => shiftedDates('x', 'y', 'z'))
})

test('a new date is suggested on the same weekday and time, in the first week ahead', async () => {
  const { nextWeeklySlot } = await import('../src/lib/event-draft.ts')
  assert.equal(nextWeeklySlot('2026-12-04T07:00:00Z', Date.parse('2026-12-27T12:00:00Z')), '2027-01-01T07:00:00.000Z')
  assert.equal(nextWeeklySlot('2027-02-05T07:00:00Z', Date.parse('2026-12-27T12:00:00Z')), '2027-02-12T07:00:00.000Z')
})
