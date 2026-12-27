import test from 'node:test'
import assert from 'node:assert/strict'
import { monthGrid, addMinutes, minutesBetween, shiftMonth, pickerLabel, monthTitle } from '../src/lib/date-picker.ts'

test('the month grid starts on Monday and covers six weeks', () => {
  const grid = monthGrid(2027, 0) // January 2027 starts on a Friday
  assert.equal(grid.length, 42)
  assert.deepEqual(grid[0], { date: '2026-12-28', day: 28, inMonth: false })
  assert.deepEqual(grid[4], { date: '2027-01-01', day: 1, inMonth: true })
  assert.equal(grid.filter(c => c.inMonth).length, 31)
  assert.equal(monthGrid(2027, 1).filter(c => c.inMonth).length, 28)
})

test('times move across days, months and years', () => {
  assert.equal(addMinutes('2027-01-16T22:30', 180), '2027-01-17T01:30')
  assert.equal(addMinutes('2026-12-31T23:00', 60), '2027-01-01T00:00')
  assert.equal(addMinutes('bad', 60), 'bad')
  assert.equal(minutesBetween('2027-01-16T16:00', '2027-01-16T20:30'), 270)
  assert.equal(minutesBetween('', '2027-01-16T20:30'), null)
  assert.deepEqual(shiftMonth(2026, 11, 1), [2027, 0])
  assert.deepEqual(shiftMonth(2027, 0, -1), [2026, 11])
})

test('labels read naturally in French', () => {
  assert.match(pickerLabel('2027-01-16T16:00'), /^Sam\. 16 janv\. 2027 · 16:00$/)
  assert.match(pickerLabel('2027-01-16'), /^Sam\. 16 janv\. 2027$/)
  assert.equal(pickerLabel(''), '')
  assert.equal(monthTitle(2027, 0), 'janvier 2027')
})
