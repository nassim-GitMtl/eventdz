import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('groups reserve seats together and each person can be counted again', async () => {
  const { db, actor, scalar } = await freshDatabase()
  const read = () => scalar('SELECT roll_call($1)', [ids.paid])
  const seats = () => scalar('SELECT current_participants FROM events WHERE id=$1', [ids.paid])
  try {
    await actor(ids.alice)
    const join = () => scalar("INSERT INTO event_participants(event_id,user_id,companions) VALUES ($1,$2,ARRAY['Ali','Ali']) RETURNING id", [ids.paid,ids.alice])
    await assert.rejects(join(), /full/)
    await actor(ids.manager)
    await db.query('UPDATE events SET max_participants=3 WHERE id=$1',[ids.paid])
    await actor(ids.alice)
    const id = await join()
    assert.equal(await seats(),3)
    await assert.rejects(read(), /Organizer required/)
    await actor(ids.manager)
    const first = await read()
    assert.equal(first.people.length,3)
    const key = first.people[2].id
    assert.notEqual(first.people[1].id,key)
    await scalar('SELECT roll_call($1,$2,$3,true)',[ids.paid,first.revision,key])
    const marked = await read()
    assert.deepEqual(marked.present,[key])
    await scalar('SELECT roll_call($1,$2)',[ids.paid,marked.revision])
    assert.deepEqual((await read()).present,[])
    await assert.rejects(scalar('SELECT roll_call($1,$2,$3,true)',[ids.paid,marked.revision,key]), /Stale/)
    await actor(ids.alice)
    await db.query("UPDATE event_participants SET status='cancelled' WHERE id=$1",[id])
    assert.equal(await seats(),0)
    await db.query("SELECT rejoin_event($1, guests => ARRAY['Sara'])",[ids.paid])
    assert.equal(await seats(),2)
  } finally { await db.close() }
})

test('only the outing organizer can start a private thread from the card', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.alice)
    const id = await scalar('INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2) RETURNING id',[ids.free,ids.alice])
    const send = () => scalar("SELECT message_participant($1,'Bonjour')",[id])
    await assert.rejects(send(), /Organizer required/)
    await actor(ids.manager)
    const chat = await send()
    assert.equal(await send(),chat)
    await actor(ids.alice)
    assert.equal(await scalar('SELECT type FROM chats WHERE id=$1',[chat]),'direct')
    assert.equal(await scalar('SELECT count(*)::int FROM messages WHERE chat_id=$1',[chat]),2)
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM messages WHERE chat_id=$1',[chat]),0)
  } finally { await db.close() }
})
