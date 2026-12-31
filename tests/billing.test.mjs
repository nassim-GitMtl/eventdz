import test from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('trial, credits and payment review (publication quota on hold)', async t => {
 const {db, actor, scalar}=await freshDatabase()
 t.after(()=>db.close())
 await db.query("update profiles set role='admin' where user_id=$1",[ids.bob])
 await actor(ids.manager)
 const bill=(action,item='',ref='',target=null)=>scalar('select billing($1,$2,$3,$4)',[action,item,ref,target])
 const submit=()=>db.query("insert into events(organizer_id,title,slug,description,start_date,end_date,status,max_participants) values(auth.uid(),'Test',gen_random_uuid()::text,'Test',now()+interval '1 day',now()+interval '2 days','pending_approval',10)")
 // The free limit is on hold (202612310001), so a third outing this month goes through.
 await submit()
 assert.equal((await bill('trial')).included,2)
 await submit()
 await assert.rejects(bill('trial'))
 assert.equal((await bill('feature','','',ids.free)).included,1)
 await assert.rejects(bill('feature','','',ids.free))
 assert.equal(await scalar('select featured_ids()'),ids.free)
 const order=(await bill('buy','agency','ABC123')).orders[0]
 await assert.rejects(bill('approve','','',order.id))
 await actor(ids.bob)
 await bill('approve','','',order.id)
 await actor(ids.manager)
 assert.equal((await bill('read')).orders[0].state,'approved')
})

test('manual credits require approval, cannot be reused and expire on the homepage', async t => {
 const {db, actor, scalar}=await freshDatabase()
 t.after(()=>db.close())
 await db.query("update profiles set role='admin' where user_id=$1",[ids.bob])
 const bill=(action,item='',ref='',target=null)=>scalar('select billing($1,$2,$3,$4)',[action,item,ref,target])
 await actor(ids.manager)
 const first=(await bill('buy','credit','REF1')).orders[0]
 await assert.rejects(bill('feature','','',ids.free))
 await actor(ids.bob)
 await bill('reject','','',first.id)
 await actor(ids.manager)
 assert.equal((await bill('read')).extra,0)
 const next=(await bill('buy','credit','REF2')).orders[0]
 await actor(ids.bob)
 await bill('approve','','',next.id)
 await actor(ids.manager)
 assert.equal((await bill('read')).extra,1)
 await bill('feature','','',ids.free)
 await assert.rejects(bill('feature','','',ids.paid))
 await bill('trial')
 await db.exec("reset role; update placements set ends_at=now(); update billing_orders set ends_at=now() where product='trial'")
 await actor(ids.manager)
 assert.equal((await bill('read')).included,0)
 assert.equal(await scalar('select count(*)::int from featured_ids()'),0)
 await actor(ids.alice)
 await assert.rejects(bill('read'))
 await assert.rejects(db.query('select * from billing_orders'))
})
