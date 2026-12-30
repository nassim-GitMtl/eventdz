import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { checkInBlock, checkInOpensAt, checkInErrorMessage } from '../src/lib/check-in.ts'

// The live case: accepted at 10:07 UTC on a paid outing starting tomorrow 08:00 UTC, payment pending.
const now = Date.parse('2026-12-30T10:07:00Z')
const paid = { status: 'published', pricing_type: 'paid', start_date: '2026-12-31T08:00:00Z', end_date: '2026-12-31T18:00:00Z' }
const free = { ...paid, pricing_type: 'free' }

test('an accepted member with payment pending cannot be marked present yet', () => {
  assert.equal(checkInBlock(paid, { status: 'approved', payment_status: 'pending' }, now), 'unpaid')
  assert.equal(checkInBlock(paid, { status: 'approved', payment_status: 'proof_uploaded' }, now), 'unpaid')
})

test('a confirmed payment still waits for the outing day', () => {
  assert.equal(checkInBlock(paid, { status: 'confirmed', payment_status: 'confirmed' }, now), 'too_early')
  assert.equal(checkInBlock(free, { status: 'approved', payment_status: null }, now), 'too_early')
})

test('check-in opens 12 hours before the start, as the database allows', () => {
  assert.equal(checkInOpensAt(paid.start_date), '2026-12-30T20:00:00.000Z')
  const opening = Date.parse('2026-12-30T20:00:00Z')
  assert.equal(checkInBlock(paid, { status: 'confirmed', payment_status: 'confirmed' }, opening), null)
  assert.equal(checkInBlock(free, { status: 'approved', payment_status: null }, opening - 1000), 'too_early')
  assert.equal(checkInBlock(free, { status: 'paid', payment_status: null }, opening), null)
})

test('ended or unpublished outings take no check-in', () => {
  const after = Date.parse('2026-12-31T18:00:01Z')
  assert.equal(checkInBlock(free, { status: 'approved', payment_status: null }, after), 'ended')
  assert.equal(checkInBlock({ ...free, status: 'cancelled' }, { status: 'approved', payment_status: null }, now), 'not_published')
})

test('only accepted registrations can be marked present', () => {
  const opening = Date.parse('2026-12-30T20:00:00Z')
  for (const status of ['pending', 'waitlisted', 'payment_pending', 'rejected', 'cancelled', 'checked_in']) {
    assert.equal(checkInBlock(free, { status, payment_status: null }, opening), 'not_accepted', status)
  }
})

test('database refusals read in French', () => {
  assert.match(checkInErrorMessage({ message: 'Ticket is not eligible for check-in' }), /paiement confirmé/)
  assert.match(checkInErrorMessage({ message: 'Check-in is not open for this event' }), /12 heures avant/)
  assert.match(checkInErrorMessage({ message: 'Ticket not valid for this event' }), /ne correspond pas/)
  assert.match(checkInErrorMessage({ message: 'Only approved participants can check in' }), /acceptés/)
  assert.equal(checkInErrorMessage(new Error('boom')), 'Une erreur est survenue. Réessayez.')
  for (const text of ['Ticket is not eligible for check-in', 'Check-in is not open for this event']) assert.doesNotMatch(checkInErrorMessage({ message: text }), /[A-Z][a-z]+ is /)
})

test('the dashboard offers Présent only when check-in is possible and says why otherwise', async () => {
  const page = await readFile(new URL('../src/components/dashboard/OutingParticipants.tsx', import.meta.url), 'utf8')
  assert.match(page, /checkInBlock\(event, p, openedAt\)/)
  assert.doesNotMatch(page, /\(p\.status === 'approved' \|\| p\.status === 'confirmed'\) && \(\s*<Button[^>]*handleCheckIn/)
  assert.match(page, /Présent possible une fois le paiement confirmé/)
  assert.match(page, /Présent possible dès le/)
  assert.match(page.slice(page.indexOf('const handleCheckIn')), /toast\.error\(checkInErrorMessage\(error\)\)/)
  const scanner = await readFile(new URL('../src/components/events/TicketScanner.tsx', import.meta.url), 'utf8')
  assert.match(scanner, /setError\(checkInErrorMessage\(error\)\)/)
})
