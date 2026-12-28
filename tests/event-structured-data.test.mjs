import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { eventStructuredData, jsonLdScript, algiersIso, attendedLabel } from '../src/lib/event-structured-data.ts'

const site = 'https://eventdz.amplify.app/'
const before = Date.parse('2027-01-10T08:00:00Z')

const hike = {
  id: 'e1',
  title: '  Randonnée au Djurdjura ',
  description: 'Départ à 7h30.\n\n  Prévoir de bonnes chaussures.',
  short_description: 'Une journée en montagne',
  start_date: '2027-01-15T06:30:00+00:00',
  end_date: '2027-01-15T16:00:00+00:00',
  status: 'published',
  is_online: false,
  online_link: 'https://meet.example/private',
  address: 'Col de Tirourda',
  meeting_point: 'Parking de la gare routière',
  pricing_type: 'paid',
  price: 2500,
  max_participants: 20,
  current_participants: 12,
  created_at: '2027-01-02T09:00:00Z',
  city: { name_fr: 'Tizi Ouzou' },
  wilaya: { name_fr: 'Tizi Ouzou' },
  images: [
    { url: 'https://cdn.example/b.jpg', is_cover: false, order_index: 0 },
    { url: 'https://cdn.example/cover.jpg', is_cover: true, order_index: 2 },
    { url: 'blob:local-preview', is_cover: false, order_index: 1 },
  ],
  organizer: { full_name: 'Samir B.', username: 'samir', organizer_profile: { organization_name: 'Atlas Rando' } },
}

test('a published outing gives Google its date, place, price and organizer', () => {
  const data = eventStructuredData(hike, site, before)
  assert.equal(data['@context'], 'https://schema.org')
  assert.equal(data['@type'], 'Event')
  assert.equal(data.name, 'Randonnée au Djurdjura')
  assert.equal(data.url, 'https://eventdz.amplify.app/events/e1')
  assert.equal(data.startDate, '2027-01-15T07:30:00+01:00', 'Algiers time with its offset')
  assert.equal(data.endDate, '2027-01-15T17:00:00+01:00')
  assert.equal(data.eventStatus, 'https://schema.org/EventScheduled')
  assert.equal(data.eventAttendanceMode, 'https://schema.org/OfflineEventAttendanceMode')
  assert.deepEqual(data.location, {
    '@type': 'Place',
    name: 'Parking de la gare routière',
    address: { '@type': 'PostalAddress', streetAddress: 'Col de Tirourda', addressLocality: 'Tizi Ouzou', addressRegion: 'Tizi Ouzou', addressCountry: 'DZ' },
  })
  assert.equal(data.description, 'Départ à 7h30. Prévoir de bonnes chaussures.')
  assert.deepEqual(data.image, ['https://cdn.example/cover.jpg', 'https://cdn.example/b.jpg'], 'cover first, only real URLs')
  assert.deepEqual(data.offers, {
    '@type': 'Offer', url: 'https://eventdz.amplify.app/events/e1', price: 2500, priceCurrency: 'DZD',
    availability: 'https://schema.org/InStock', validFrom: '2027-01-02T10:00:00+01:00',
  })
  assert.deepEqual(data.organizer, { '@type': 'Organization', name: 'Atlas Rando', url: 'https://eventdz.amplify.app/profile/samir' })
  assert.equal(data.isAccessibleForFree, undefined)
  assert.ok(!JSON.stringify(data).includes('meet.example'), 'the private meeting link never leaves the page')
})

test('free, full, finished and cancelled outings say so', () => {
  const free = eventStructuredData({ ...hike, pricing_type: 'free', price: 0 }, site, before)
  assert.equal(free.offers.price, 0)
  assert.equal(free.isAccessibleForFree, true)

  assert.equal(eventStructuredData({ ...hike, current_participants: 20 }, site, before).offers.availability, 'https://schema.org/SoldOut')
  assert.equal(eventStructuredData({ ...hike, status: 'full' }, site, before).offers.availability, 'https://schema.org/SoldOut')
  assert.equal(eventStructuredData({ ...hike, max_participants: null }, site, before).offers.availability, 'https://schema.org/InStock')

  const over = eventStructuredData(hike, site, Date.parse('2027-01-16T08:00:00Z'))
  assert.equal(over.offers, undefined, 'nothing to book once it is over')
  assert.equal(over.startDate, '2027-01-15T07:30:00+01:00')

  const cancelled = eventStructuredData({ ...hike, status: 'cancelled' }, site, before)
  assert.equal(cancelled.eventStatus, 'https://schema.org/EventCancelled')
  assert.equal(cancelled.offers, undefined)
})

test('online outings point at the page; place falls back to city, then wilaya', () => {
  const online = eventStructuredData({ ...hike, is_online: true }, site, before)
  assert.deepEqual(online.location, { '@type': 'VirtualLocation', url: 'https://eventdz.amplify.app/events/e1' })
  assert.equal(online.eventAttendanceMode, 'https://schema.org/OnlineEventAttendanceMode')

  const noMeeting = eventStructuredData({ ...hike, meeting_point: ' ', address: null, city: null }, site, before)
  assert.deepEqual(noMeeting.location, { '@type': 'Place', name: 'Tizi Ouzou', address: { '@type': 'PostalAddress', addressRegion: 'Tizi Ouzou', addressCountry: 'DZ' } })

  const person = eventStructuredData({ ...hike, organizer: { full_name: 'Samir B.', username: null } }, site, before)
  assert.deepEqual(person.organizer, { '@type': 'Person', name: 'Samir B.' })
  assert.equal(eventStructuredData({ ...hike, organizer: null }, site, before).organizer, undefined)
})

test('drafts and outings under review are never marked up', () => {
  for (const status of ['draft', 'pending_approval', 'archived']) assert.equal(eventStructuredData({ ...hike, status }, site, before), null, status)
  assert.equal(eventStructuredData({ ...hike, start_date: 'not a date' }, site, before), null)
  assert.equal(algiersIso(null), null)
})

test('the JSON-LD cannot close its script tag', () => {
  const out = jsonLdScript({ name: 'Sortie </script><script>alert(1)</script>', note: 'a\u2028b' })
  assert.ok(!out.includes('<'), out)
  assert.ok(!out.includes('\u2028'))
  assert.deepEqual(JSON.parse(out), { name: 'Sortie </script><script>alert(1)</script>', note: 'a\u2028b' })
})

test('a finished outing counts who took part', () => {
  assert.equal(attendedLabel(0), 'Aucun participant')
  assert.equal(attendedLabel(1), '1 personne y a participé')
  assert.equal(attendedLabel(14), '14 personnes y ont participé')
})

test('event pages, the sitemap and the cards are wired up', async () => {
  const page = await readFile(new URL('../src/app/events/[id]/page.tsx', import.meta.url), 'utf8')
  assert.match(page, /type="application\/ld\+json"/)
  assert.match(page, /jsonLdScript\(structured\)/)

  const sitemap = await readFile(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8')
  assert.match(sitemap, /\/events\/\$\{event\.id\}/)
  assert.match(sitemap, /\.eq\('is_public', true\)/)
  assert.match(sitemap, /export const revalidate/)

  const detail = await readFile(new URL('../src/app/events/[id]/EventDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(detail, /hasEnded \? event\.current_participants > 0 && \(/)
  assert.match(detail, /attendedLabel\(event\.current_participants\)/)

  for (const file of ['../src/app/profile/[username]/PublicProfileClient.tsx', '../src/app/profile/page.tsx']) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8')
    assert.match(source, /<EventCard [^>]*ended=\{Date\.parse\(event\.end_date\) < loadedAt\}/, file)
  }
})
