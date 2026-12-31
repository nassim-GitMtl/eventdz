import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { outingEndAction } from '../src/lib/outing-actions.ts'

const now = Date.parse('2027-01-01T12:00:00Z')
const at = (status, end) => outingEndAction({ status, end_date: end }, now)
const future = '2027-01-10T00:00:00Z', past = '2026-12-20T00:00:00Z'

test('a published outing still to come can be cancelled', () => {
  assert.equal(at('published', future), 'cancel')
})

test('drafts, outings in moderation, cancelled or past outings can be archived', () => {
  for (const status of ['draft', 'pending_approval', 'cancelled', 'completed']) assert.equal(at(status, future), 'archive', status)
  assert.equal(at('published', past), 'archive')
})

test('archived outings, and full or closed ones still to come, offer nothing', () => {
  assert.equal(at('archived', past), null)
  assert.equal(at('full', future), null)
  assert.equal(at('closed', future), null)
})

test('the outing page asks before cancelling or archiving, and checks the write', async () => {
  const page = await readFile(new URL('../src/app/(dashboard)/dashboard/outings/[id]/page.tsx', import.meta.url), 'utf8')
  for (const needle of ['outingEndAction(', 'Annuler la sortie', 'Archiver la sortie', "status: next", '<Modal', ".select('id').single()", 'seront prévenus'])
    assert.ok(page.includes(needle), needle)
  assert.doesNotMatch(page, /window\.confirm|confirm\(/)
})
