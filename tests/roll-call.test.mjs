import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changePresence, nextStop } from '../src/lib/trip-day.ts'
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

test('trip day saves offline stops once, protects history and detects stale changes', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2)',[ids.free,ids.alice])
    const sync = draft => scalar('SELECT trip_day($1,$2)',[ids.free,draft ?? null])
    await assert.rejects(sync(), /Organizer required/)
    await actor(ids.manager)
    const first = await sync()
    const roster = first.people.map(p => p.id)
    const draft = { revision: first.revision, token: crypto.randomUUID(), roster,
      history: [{id:crypto.randomUUID(),at:new Date().toISOString(),name:'Départ',present:roster}],
      current:{name:'Retour',departure:'17:10',present:[]} }
    const saved = await sync(draft)
    assert.equal(saved.conflict,false)
    assert.deepEqual(saved.history[0].present,roster)
    assert.deepEqual(saved.current,draft.current)
    assert.equal((await sync(draft)).history.length,1)
    assert.equal((await sync({...draft,token:crypto.randomUUID()})).conflict,true)
    assert.equal((await sync({...draft,revision:saved.revision,token:crypto.randomUUID(),roster:[]})).conflict,true)
    let offline = { ...draft, token: crypto.randomUUID(), revision:saved.revision, history:[] }
    offline.current = changePresence(offline.current, roster[0])
    offline = nextStop(offline,'Pause','17:30')
    offline = nextStop(offline,'Bus','18:00')
    const restored = await sync(JSON.parse(JSON.stringify(offline)))
    assert.equal(restored.history.length,3)
    assert.equal(restored.current.name,'Bus')
    assert.deepEqual(restored.current.present,[])
    assert.deepEqual(restored.history.find(h => h.name === 'Retour').present,roster)
    assert.equal((await sync(offline)).history.length,3)
    await assert.rejects(sync({...offline,revision:restored.revision,token:crypto.randomUUID(),current:{...offline.current,present:['unknown']}}),/Invalid checkpoint/)
    await actor(ids.alice)
    await assert.rejects(db.query('SELECT * FROM trip_checkpoints'),/permission denied/)
  } finally { await db.close() }
})

test('a passenger belongs to one bus, with independent attendance and historical rosters', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.manager)
    await db.query('UPDATE events SET max_participants=4 WHERE id=$1',[ids.free])
    await actor(ids.alice)
    await db.query("INSERT INTO event_participants(event_id,user_id,companions) VALUES ($1,$2,ARRAY['Lina','Sami'])",[ids.free,ids.alice])
    await actor(ids.manager)
    const sync = draft => scalar('SELECT trip_day($1,$2)',[ids.free,draft ?? null])
    const first = await sync()
    const roster = first.people.map(p => p.id)
    const bus = (name,members) => ({id:crypto.randomUUID(),name,members,current:{name:'Départ',departure:'',present:[members[0]]}})
    const a = bus('Bleu',roster.slice(0,2)), b = bus('Vert',roster.slice(2))
    const draft = { revision:first.revision,token:crypto.randomUUID(),roster,current:first.current,history:[],buses:[a,b] }
    await assert.rejects(sync({...draft,buses:[a,{...b,members:roster}]}),/Invalid bus assignment/)
    await assert.rejects(sync({...draft,buses:[{...a,current:b.current},b]}),/Invalid bus assignment/)
    const saved = await sync(draft)
    assert.deepEqual(saved.buses,[a,b])
    const archive = {...a.current,id:crypto.randomUUID(),at:new Date().toISOString(),members:a.members,busId:a.id,busName:a.name}
    const reset = await sync({...draft,revision:saved.revision,token:crypto.randomUUID(),history:[archive],
      buses:[{...a,current:{...a.current,present:[]}},b]})
    assert.deepEqual(reset.buses[0].current.present,[])
    assert.deepEqual(reset.buses[1],b)
    assert.equal(reset.history[0].busId,a.id)
    assert.deepEqual(reset.history[0].people.map(p=>p.id),a.members)
    await actor(ids.alice)
    await db.query("UPDATE event_participants SET status='cancelled' WHERE event_id=$1",[ids.free])
    await actor(ids.manager)
    const after = await sync()
    assert.deepEqual(after.buses[0].members,[])
    assert.equal(after.history[0].people.length,2)
  } finally { await db.close() }
})
