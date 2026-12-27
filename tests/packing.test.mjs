import test from 'node:test'
import assert from 'node:assert/strict'
import { packingItems, togglePackingItem, packingSuggestions, hasPackingItem } from '../src/lib/packing.ts'

test('old free-text lists still read as items', () => {
  assert.deepEqual(packingItems('Chaussures de randonnée, eau (1,5L min), repas, crème solaire...'), ['Chaussures de randonnée', 'eau (1,5L min)', 'repas', 'crème solaire...'])
  assert.deepEqual(packingItems('- Eau\n- Repas\n\n• Lampe'), ['Eau', 'Repas', 'Lampe'])
  assert.deepEqual(packingItems('Eau 1,5 L; Eau 1,5 L'), ['Eau 1,5 L'], 'commas inside numbers stay, duplicates go')
  assert.deepEqual(packingItems(null), [])
})

test('tapping a suggestion adds it on its own line, tapping again removes it', () => {
  const one = togglePackingItem('Eau, repas', 'Crème solaire')
  assert.equal(one, 'Eau\nrepas\nCrème solaire')
  assert.equal(hasPackingItem(one, 'creme solaire'), true, 'accents and case do not matter')
  assert.equal(togglePackingItem(one, 'crème solaire'), 'Eau\nrepas')
})

test('suggestions follow the kind of outing and the season, without repeats', () => {
  const summerHike = packingSuggestions(1, 6, 'Chaussures de randonnée')
  assert.ok(!summerHike.includes('Chaussures de randonnée'))
  assert.ok(summerHike.includes('Crème solaire'))
  assert.ok(summerHike.includes('Pièce d’identité'))
  assert.ok(packingSuggestions(1, 0, '').includes('Bonnet et gants'))
  assert.ok(!packingSuggestions(8, 6, '').includes('Crème solaire'), 'no sun cream for an indoor meetup')
  const beach = packingSuggestions(2, 6, '')
  assert.equal(beach.filter(i => i === 'Crème solaire').length, 1)
})
