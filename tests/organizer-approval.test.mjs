import test from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('an admin approves an organizer request with every migration applied', async t => {
  const { db, actor, scalar } = await freshDatabase()
  t.after(() => db.close())
  await db.query("update profiles set role='admin' where user_id=$1", [ids.bob])
  await actor(ids.alice)
  const request = await scalar("select (request_organizer_access('0551000001', 'Je organise des randonnées depuis deux ans.')).id")
  await actor(ids.bob)
  await db.query('select review_organizer_access($1, true, true, $2)', [request, ''])
  assert.equal(await scalar('select role::text from profiles where user_id=$1', [ids.alice]), 'organizer')
})
