import test from 'node:test'
import assert from 'node:assert/strict'
import { buildEventCalendar } from '../src/lib/calendar.ts'

const event = { id: 'trip-1', title: 'Sortie, Oran; plage', description: 'Bonjour\nBEGIN:VEVENT\nATTENDEE:injected', start_date: '2026-12-05T10:00:00+01:00', end_date: '2026-12-05T14:00:00+01:00', address: 'Oran' }
test('calendar exports UTC dates, a public event link and escaped untrusted text', () => {
  const result = buildEventCalendar(event, 'https://eventdz-khaki.vercel.app', new Date('2026-12-01T00:00:00Z'))
  assert.ok(result.includes('DTSTART:20261205T090000Z\r\n'))
  assert.ok(result.includes('DTEND:20261205T130000Z\r\n'))
  assert.ok(result.includes('SUMMARY:Sortie\\, Oran\\; plage'))
  assert.equal(result.split('\r\n').filter(line => line === 'BEGIN:VEVENT').length, 1)
  assert.ok(!result.includes('\r\nATTENDEE:'))
  assert.ok(result.includes('URL:https://eventdz-khaki.vercel.app/events/trip-1'))
})
test('calendar lines are folded by UTF-8 bytes and invalid input is rejected', () => {
  const result = buildEventCalendar({ ...event, title: 'Été 🏔️ '.repeat(40) }, 'https://example.com')
  for (const line of result.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75)
  assert.ok(result.replace(/\r\n /g, '').includes(`SUMMARY:${'Été 🏔️ '.repeat(40)}`))
  assert.throws(() => buildEventCalendar({ ...event, end_date: event.start_date }, 'https://example.com'))
  assert.throws(() => buildEventCalendar(event, 'javascript:alert(1)'))
})
