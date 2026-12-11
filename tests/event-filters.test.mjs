import test from 'node:test'
import assert from 'node:assert/strict'
import { parseEventFilters, eventFiltersUrl, validFilterDate, eventDateBoundary, containsPattern } from '../src/lib/event-filters.ts'

test('search filters survive a shared URL, including false-valued paid and in-person filters', () => {
  const params = new URLSearchParams('q=Oran&category=2&wilaya=31&price=paid&format=in-person&family=1&verified=1&gender=female&from=2026-12-05&to=2026-12-06&sort=date&view=list')
  const filters = parseEventFilters(params)
  assert.equal(filters.is_free, false)
  assert.equal(filters.is_online, false)
  assert.deepEqual(parseEventFilters(new URL(eventFiltersUrl(filters), 'https://example.com').searchParams), filters)
})

test('invalid filter values are discarded and date boundaries include the full Algerian day', () => {
  assert.equal(validFilterDate('2026-02-30'), null)
  assert.equal(validFilterDate('2028-02-29'), '2028-02-29')
  const filters = parseEventFilters(new URLSearchParams('category=-1&wilaya=oops&price=no&from=invalid&sort=bad'))
  assert.equal(filters.category_id, null)
  assert.equal(filters.wilaya_id, null)
  assert.equal(filters.is_free, null)
  assert.equal(filters.date_from, null)
  assert.equal(eventFiltersUrl(filters), '/explore')
  assert.equal(eventDateBoundary('2026-12-05'), '2026-12-05T00:00:00.000+01:00')
  assert.equal(eventDateBoundary('2026-12-05', true), '2026-12-05T23:59:59.999+01:00')
  assert.equal(eventDateBoundary('2026-12-05T10:00:00Z'), '2026-12-05T10:00:00Z')
})

test('search text is matched literally, not as LIKE wildcards', () => {
  assert.equal(containsPattern('Oran'), '%Oran%')
  assert.equal(containsPattern('100%_off'), '%100\\%\\_off%')
  assert.equal(containsPattern('a\\b'), '%a\\\\b%')
})
