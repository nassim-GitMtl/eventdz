import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeMessages, olderMessagesFilter, isUuid } from '../src/lib/messaging.ts'

test('message reconciliation deduplicates send acknowledgements and realtime events without mixing rooms', () => {
  const a = { id: 'a', chat_id: 'room', created_at: '2026-12-05T10:00:00Z', content: 'old' }
  const b = { id: 'b', chat_id: 'room', created_at: a.created_at, content: 'second' }
  assert.deepEqual(mergeMessages([b, a], [{ ...a, content: 'hydrated' }, { ...a, id: 'other', chat_id: 'elsewhere' }], 'room'), [{ ...a, content: 'hydrated' }, b])
  assert.deepEqual(mergeMessages([a], [], 'elsewhere'), [])
})

test('message pagination uses a validated timestamp and UUID tie breaker', () => {
  const id = '43892c3b-d61b-4cb2-b443-9d014b3f46e9'
  const created_at = '2026-12-05T10:00:00.000+00:00'
  assert.equal(isUuid(id), true)
  assert.equal(isUuid('javascript:alert(1)'), false)
  assert.equal(olderMessagesFilter({ id, created_at }), `created_at.lt.${created_at},and(created_at.eq.${created_at},id.lt.${id})`)
  assert.throws(() => olderMessagesFilter({ id, created_at: '2026-12-05),sender_id.neq.fake' }))
})
