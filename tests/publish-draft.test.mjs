import test from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('an organizer sends a saved draft to moderation with every migration applied', async t => {
  const { db, actor, scalar } = await freshDatabase()
  t.after(() => db.close())
  await actor(ids.manager)
  const draft = await scalar("insert into events(organizer_id,title,slug,description,start_date,end_date,status,max_participants,pricing_type,price,payment_methods) values(auth.uid(),'Sortie Taghit',gen_random_uuid()::text,'Taghit sahara',now()+interval '8 days',now()+interval '10 days','draft',20,'paid',6000,'{free,cash,baridimob}') returning id")
  const rows = await db.query("update events set status='pending_approval' where id=$1 returning status", [draft])
  assert.equal(rows.rows[0]?.status, 'pending_approval')
})
