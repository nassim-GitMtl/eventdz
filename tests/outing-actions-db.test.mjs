import test from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('an organizer cancels a published outing, members are told, then archives it', async t => {
  const { db, actor, scalar } = await freshDatabase()
  t.after(() => db.close())
  await db.query("update events set status='published', max_participants=10, start_date=now()+interval '5 days', end_date=now()+interval '6 days' where id=$1", [ids.free])
  await actor(ids.alice)
  await db.query('select join_event($1)', [ids.free]).catch(() => db.query("insert into event_participants(event_id,user_id,status) values($1,auth.uid(),'confirmed')", [ids.free]))
  await actor(ids.bob)
  const blocked = await db.query("update events set status='cancelled' where id=$1 returning id", [ids.free]).catch(() => ({ rows: [] }))
  assert.equal(blocked.rows.length, 0)
  await actor(ids.manager)
  await db.query("update events set status='cancelled' where id=$1", [ids.free])
  await actor(ids.alice)
  assert.equal(await scalar("select body from notifications where user_id=$1 and type='event_cancelled'", [ids.alice]), 'L’organisateur a annulé cette sortie.')
  await actor(ids.manager)
  await db.query("update events set status='archived' where id=$1", [ids.free])
  assert.equal(await scalar('select status::text from events where id=$1', [ids.free]), 'archived')
})
