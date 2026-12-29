import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('home shows current and upcoming listings directly after the compact search header', async () => {
  const page = await readFile(new URL('../src/app/page.tsx', import.meta.url), 'utf8')
  const discovery = await readFile(new URL('../src/components/events/HomeDiscovery.tsx', import.meta.url), 'utf8')
  const hero = await readFile(new URL('../src/components/layout/LandingHero.tsx', import.meta.url), 'utf8')
  assert.ok(page.indexOf('<HomeDiscovery') < page.indexOf('<CategoriesSection'))
  assert.doesNotMatch(page, /FeaturedEventsSection/)
  assert.match(discovery, /useEvents\(filters, 9\)/)
  assert.match(discovery, /sort: 'date'/)
  assert.doesNotMatch(discovery, /date_from:/, 'ongoing events must not be hidden by a start-date cutoff')
  const eventsService = await readFile(new URL('../src/services/events.ts', import.meta.url), 'utf8')
  assert.match(eventsService, /\.gte\('end_date', new Date\(\)\.toISOString\(\)\)/, 'discovery excludes ended events, not ongoing ones')
  assert.ok(discovery.indexOf('<LandingHero') < discovery.indexOf('id="trips"'))
  assert.match(discovery, /category_id: category.id/)
  assert.match(discovery, /search: search.trim\(\), wilaya_id:/)
  assert.match(discovery, /noUpcomingTrips/)
  assert.match(discovery, /onClick=\{loadMore\}/)
  assert.match(hero, /role="search"/)
  assert.match(hero, /event.preventDefault\(\); onSearch\(\)/)
  assert.doesNotMatch(hero, /min-h-\[400px\]|text-gradient|sm:translate-y-1\/2|floating|highlights\.map/)
  assert.match(hero, /text-\[2.75rem\]/, 'phone headline')
  assert.match(hero, /lg:text-\[5.25rem\]/, 'desktop headline')
})
