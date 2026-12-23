import test from 'node:test'
import assert from 'node:assert/strict'
import { fromAlgiersInput, toAlgiersInput, algiersWallClock, algiersInputNow } from '../src/lib/algiers-time.ts'

test('a time typed in the form is stored as that time in Algiers', () => {
  assert.equal(fromAlgiersInput('2026-12-04T11:30'), '2026-12-04T10:30:00.000Z')
  assert.equal(fromAlgiersInput('2027-07-01T00:15'), '2027-06-30T23:15:00.000Z')
})

test('stored instants come back to the form unchanged, across midnight', () => {
  for (const value of ['2026-12-04T11:30', '2027-01-01T00:00', '2026-12-31T23:59']) {
    assert.equal(toAlgiersInput(fromAlgiersInput(value)), value)
  }
  assert.equal(toAlgiersInput('2026-12-04T10:30:00+00:00'), '2026-12-04T11:30')
  assert.equal(toAlgiersInput(null), '')
  assert.equal(toAlgiersInput('not a date'), '')
})

test('wall clock reads Algiers hours whatever the runtime timezone', () => {
  const wall = algiersWallClock(new Date('2026-12-04T10:30:00Z'))
  assert.equal(wall.getHours(), 11)
  assert.equal(wall.getMinutes(), 30)
  assert.equal(algiersInputNow(Date.parse('2026-12-31T23:30:00Z')), '2027-01-01T00:30')
})
