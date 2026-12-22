import test from 'node:test'
import assert from 'node:assert/strict'
import { savedSearchLabel, parseSavedSearches, addSavedSearch, MAX_SAVED_SEARCHES } from '../src/lib/saved-searches.ts'

test('saved search labels describe the filters in plain words', () => {
  assert.equal(savedSearchLabel({ search: 'plage', is_free: true }, { wilaya: 'Béjaïa' }), '« plage » · Béjaïa · Gratuit')
  assert.equal(savedSearchLabel({}), 'Recherche')
})

test('stored searches are validated, deduplicated and capped', () => {
  const raw = JSON.stringify([
    { url: '/explore?q=a', label: 'A' }, { url: '/explore?q=a', label: 'dup' },
    { url: 'https://evil.example/explore?q=x', label: 'external' }, { url: '/explore?q=b', label: 5 }, 'junk',
  ])
  assert.deepEqual(parseSavedSearches(raw), [{ url: '/explore?q=a', label: 'A' }])
  assert.deepEqual(parseSavedSearches('not json'), [])
  let list = []
  for (let i = 0; i < 12; i++) list = addSavedSearch(list, { url: `/explore?q=${i}`, label: String(i) })
  assert.equal(list.length, MAX_SAVED_SEARCHES)
  assert.equal(list[0].url, '/explore?q=11')
  assert.equal(addSavedSearch(list, { url: '/explore?q=5', label: '5' })[0].url, '/explore?q=5')
})
