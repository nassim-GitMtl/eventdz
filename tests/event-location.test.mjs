import test from 'node:test'
import assert from 'node:assert/strict'
import { safeMapsLink, parseCoordinates, locationQuery, directionsUrl, mapEmbedUrl } from '../src/lib/event-location.ts'

test('only https links to map services are kept', () => {
  assert.equal(safeMapsLink('https://maps.app.goo.gl/abc123'), 'https://maps.app.goo.gl/abc123')
  assert.equal(safeMapsLink('https://www.google.dz/maps/place/Chréa'), 'https://www.google.dz/maps/place/Chr%C3%A9a')
  assert.equal(safeMapsLink('javascript:alert(1)'), null)
  assert.equal(safeMapsLink('http://maps.google.com'), null)
  assert.equal(safeMapsLink('https://evil.example/maps'), null)
  assert.equal(safeMapsLink('https://google.com.evil.example/'), null)
})

test('coordinates come out of the usual Google Maps link shapes', () => {
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/place/X/@36.4272,2.8836,15z'), { lat: 36.4272, lng: 2.8836 })
  assert.deepEqual(parseCoordinates('https://www.google.com/maps?q=36.75,3.05'), { lat: 36.75, lng: 3.05 })
  assert.deepEqual(parseCoordinates('https://www.google.com/maps/place/X/data=!3d36.42!4d2.88'), { lat: 36.42, lng: 2.88 })
  assert.equal(parseCoordinates('https://maps.app.goo.gl/abc'), null)
})

test('the map query prefers coordinates, else the written meeting point in Algeria', () => {
  assert.equal(locationQuery({ mapsLink: 'https://www.google.com/maps/@36.4272,2.8836,15z', meetingPoint: 'Gare' }), '36.4272,2.8836')
  assert.equal(locationQuery({ meetingPoint: 'Gare de Blida', city: 'Blida', wilaya: 'Blida' }), 'Gare de Blida, Blida, Algérie')
  assert.equal(locationQuery({ city: 'Bab Ezzouar', wilaya: 'Alger' }), 'Bab Ezzouar, Alger, Algérie')
  assert.equal(locationQuery({}), null)
  assert.match(directionsUrl('Gare de Blida, Algérie'), /destination=Gare%20de%20Blida%2C%20Alg%C3%A9rie$/)
  assert.match(mapEmbedUrl('36.4,2.8'), /z=16&output=embed$/)
})
