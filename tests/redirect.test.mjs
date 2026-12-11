import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeRedirectPath } from '../src/lib/redirect.ts'

test('authentication redirects stay on the app origin', () => {
  for (const value of [null, '', 'https://example.test', '//example.test', '/\\example.test', '/\nexample.test']) {
    assert.equal(safeRedirectPath(value), '/')
  }
  assert.equal(safeRedirectPath('/events/123?tab=details'), '/events/123?tab=details')
})
