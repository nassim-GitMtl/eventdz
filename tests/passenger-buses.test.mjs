import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('members see only their own seats and can message current leads for their own or companion buses', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const event = ids.free
    const seats = () => scalar('SELECT my_bus_assignments($1)',[event])
    const owner = draft => scalar('SELECT trip_day($1,$2)',[event,draft ?? null])
    const send = (bus,lead) => scalar("SELECT message_bus_lead($1,$2,$3,'Bonjour')",[event,bus,lead])
    await actor(ids.manager)
    await db.query('UPDATE events SET max_participants=10 WHERE id=$1',[event])
    const register = async user => {
      await actor(user)
      return scalar("INSERT INTO event_participants(event_id,user_id,companions) VALUES ($1,$2,ARRAY['Lina','Lina']) RETURNING roster_id",[event,user])
    }
    const alice = await register(ids.alice)
    const bob = await register(ids.bob)
    assert.deepEqual(await seats(),[])
    await actor(ids.manager)
    const initial = await owner()
    const bus = (name,members,lead) => ({id:crypto.randomUUID(),name,members,lead,current:initial.current})
    const a = bus('A',[alice+':1'],null)
    const b = bus('B',[alice+':2',bob+':1',bob+':2'],bob+':1')
    const update = (previous,buses) => owner({revision:previous.revision,token:crypto.randomUUID(),roster:initial.people.map(p=>p.id),
      current:initial.current,buses,history:[]})
    let live = await update(initial,[a,b])
    assert.deepEqual(await seats(),[])
    await actor(ids.alice)
    const rows = await seats()
    assert.deepEqual(rows.map(r=>r.busName),['A','B',null])
    assert.deepEqual(rows.map(r=>r.position),[1,2,3])
    assert.equal(rows[1].leadName,'Bob')
    assert.equal(rows[0].leadName,null)
    assert.equal(JSON.stringify(rows).includes(ids.bob),false)
    await assert.rejects(send(a.id,bob),/Bus assignment changed/)
    await assert.rejects(scalar("SELECT deliver_trip_message($1,'Hi')",[ids.bob]),/permission denied/)
    const chat = await send(b.id,bob)
    await actor(ids.bob)
    assert.equal((await seats())[0].isLead,true)
    assert.equal(await scalar('SELECT content FROM messages WHERE chat_id=$1',[chat]),'Bonjour')
    await assert.rejects(send(b.id,bob),/Bus assignment changed/)
    await actor(ids.manager)
    live = await update(live,[{...a,members:[alice+':2']},{...b,members:[bob+':1',alice+':1']}])
    await actor(ids.alice)
    assert.equal(await send(b.id,bob),chat)
    await actor(ids.manager)
    live = await update(live,[a,{...b,members:[bob+':1']}])
    await actor(ids.alice)
    await assert.rejects(send(b.id,bob),/Bus assignment changed/)
    await actor(ids.manager)
    await update(live,[a,{...b,lead:null}])
    await actor(ids.alice)
    await assert.rejects(send(b.id,bob),/Bus assignment changed/)
    await db.query("UPDATE event_participants SET status='cancelled' WHERE event_id=$1 AND user_id=$2",[event,ids.alice])
    assert.deepEqual(await seats(),[])
  } finally { await db.close() }
})
