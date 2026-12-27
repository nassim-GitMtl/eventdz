import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

const token = 'ab'.repeat(32)

test('the iPhone app registers its device for the signed-in member only', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.alice)
    await db.query('SELECT register_native_push_token($1, $2)', [token.toUpperCase(), 'sandbox'])
    assert.deepEqual((await db.query('SELECT token, environment FROM native_push_tokens')).rows, [{ token, environment: 'sandbox' }])
    assert.equal(await scalar('SELECT push_enabled FROM notification_preferences WHERE user_id = $1', [ids.alice]), true)
    await assert.rejects(db.query('SELECT register_native_push_token($1)', ['not-a-token']), /check constraint/)
    await assert.rejects(db.query("INSERT INTO native_push_tokens (user_id, token) VALUES ($1, $2)", [ids.alice, 'cd'.repeat(32)]), /permission denied/)

    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM native_push_tokens'), 0, 'tokens are private')
    await db.query('SELECT unregister_native_push_token($1)', [token])
    await db.query('SELECT register_native_push_token($1)', [token])
    assert.equal(await scalar('SELECT count(*)::int FROM native_push_tokens'), 1, 'the device follows whoever signs in on it')
    await actor(ids.alice)
    assert.equal(await scalar('SELECT count(*)::int FROM native_push_tokens'), 0)

    await actor(ids.bob)
    await db.query('SELECT unregister_native_push_token($1)', [token])
    assert.equal(await scalar('SELECT count(*)::int FROM native_push_tokens'), 0)
  } finally {
    await db.close()
  }
})
