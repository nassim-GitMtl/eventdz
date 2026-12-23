import test from 'node:test'
import assert from 'node:assert/strict'
import { toCSV } from '../src/lib/csv.ts'

test('quotes, commas and line breaks stay inside their cell', () => {
  const csv = toCSV([{ Nom: 'Amine "Le guide"', Message: 'Bonjour,\nje viens avec 2 amis' }])
  assert.equal(csv, '"Nom","Message"\r\n"Amine ""Le guide""","Bonjour,\nje viens avec 2 amis"')
})

test('text a member wrote cannot run as a spreadsheet formula', () => {
  const csv = toCSV([{ Message: '=HYPERLINK("http://x")' }, { Message: '+33 6' }, { Message: '-1' }, { Message: '@SUM(A1)' }])
  for (const line of csv.split('\r\n').slice(1)) assert.match(line, /^"'/)
})
