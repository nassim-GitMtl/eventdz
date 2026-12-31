import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { eventStepErrors, agendaError, agendaRows, nextAgendaStart, shiftHour, stepMinutes } from '../src/lib/event-draft.ts'

const base = {
  title: 'Sortie Taghit', category_id: 1, description: 'Dunes et palmeraie', images: [], existing_images: [], social_links: [],
  is_public: true, language: 'fr', start_date: '2027-03-06T08:00', end_date: '2027-03-06T16:00', is_recurring: false, recurrence_rule: '',
  agenda: [], wilaya_id: 8, city_id: null, address: '', meeting_point: '', maps_link: '', is_online: false, online_link: '',
  pricing_type: 'free', price: 0, deposit_amount: 0, payment_methods: ['free'], payment_instructions: '', max_participants: null,
  waitlist_enabled: false, min_age: null, max_age: null, gender_restriction: 'any', is_family_friendly: false, is_women_only: false,
  requires_approval: false, requires_emergency_contact: false, what_to_bring: '', rules: '', cancellation_policy: '', safety_notes: '', what_is_included: '',
}
const now = Date.parse('2027-03-01T12:00:00Z')
const step = (fields) => ({ title: '', description: null, start_time: '', end_time: null, order_index: 0, ...fields })

test('a schedule step with a title needs an hour', () => {
  assert.match(eventStepErrors(1, { ...base, agenda: [step({ title: 'Départ' })] }, now).agenda, /heure/)
})

test('a schedule step with an hour needs a title', () => {
  assert.match(agendaError([step({ title: '  ', start_time: '08:00' })]), /titre/)
})

test('empty schedule steps are dropped and the rest saved with their hour', () => {
  const agenda = [
    step({}),
    step({ title: ' Départ ', description: '', start_time: '08:00', end_time: '' }),
    // Drafts saved before this fix kept the hour under `time`.
    { title: 'Arrivée aux dunes', description: 'Coucher de soleil', time: '17:30:00', order_index: 2 },
  ]
  assert.equal(agendaError(agenda), undefined)
  assert.deepEqual(agendaRows(agenda, 'e1'), [
    { event_id: 'e1', start_time: '08:00', end_time: null, title: 'Départ', description: null, order_index: 0 },
    { event_id: 'e1', start_time: '17:30', end_time: null, title: 'Arrivée aux dunes', description: 'Coucher de soleil', order_index: 1 },
  ])
})

test('the outing form saves, checks and reloads schedule hours', async () => {
  const page = await readFile(new URL('../src/app/events/create/page.tsx', import.meta.url), 'utf8')
  assert.match(page, /agendaRows\(formData\.agenda, eventId\)/)
  assert.match(page, /agendaError\(formData\.agenda\)/)
  assert.match(page, /start_time: \(a\.start_time as string\)/)
  assert.doesNotMatch(page, /start_time: item\.time/)
})

test('a new schedule step starts where the last one ends, or at the outing start', () => {
  assert.equal(nextAgendaStart([], '2027-01-08T09:15'), '09:15')
  assert.equal(nextAgendaStart([step({ title: 'Départ', start_time: '09:15', end_time: '10:00' })], '2027-01-08T09:15'), '10:00')
  assert.equal(nextAgendaStart([step({ title: 'Départ', start_time: '09:15' })], '2027-01-08T09:15'), '09:15')
  assert.equal(nextAgendaStart([step({})], '2027-01-08T09:15'), '09:15')
  assert.equal(nextAgendaStart([], ''), '')
})

test('a step length sets its end hour, past midnight too', () => {
  assert.equal(shiftHour('09:15', 30), '09:45')
  assert.equal(shiftHour('23:30', 90), '01:00')
  assert.equal(shiftHour('', 30), '')
  assert.equal(stepMinutes('09:15', '10:45'), 90)
  assert.equal(stepMinutes('23:30', '01:00'), 90)
  assert.equal(stepMinutes('', '10:00'), null)
})

test('the date step labels each step’s hours and offers step lengths', async () => {
  const form = await readFile(new URL('../src/components/forms/event/Step2DateTime.tsx', import.meta.url), 'utf8')
  for (const needle of ['nextAgendaStart(', 'shiftHour(', 'stepMinutes(', "'15 min'", "'30 min'", "'1 h'", "'2 h'", '>Début<', '>Fin'])
    assert.ok(form.includes(needle), needle)
})
