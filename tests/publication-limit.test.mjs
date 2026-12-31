import test from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

// The owner put the 2-outings-a-month free limit on hold (2026-12-31): plans exist but nothing blocks publishing.
test('organizers publish as many outings as they want while the free limit is on hold', async t => {
  const { db, actor, scalar } = await freshDatabase()
  t.after(() => db.close())
  await actor(ids.manager)
  for (let i = 0; i < 4; i++)
    await db.query("insert into events(organizer_id,title,slug,description,start_date,end_date,status,max_participants) values(auth.uid(),'Sortie',gen_random_uuid()::text,'Test',now()+interval '1 day',now()+interval '2 days','pending_approval',10)")
  assert.equal(await scalar("select count(*)::int from pg_trigger where tgname='billing_publication'"), 0)
})
