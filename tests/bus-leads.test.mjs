import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'
import { assignBus, mergeBusChanges, changePresence, nextStop } from '../src/lib/trip-day.ts'

test('bus leads can work concurrently but never see or change another bus', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const event = ids.free
    await actor(ids.manager)
    await db.query('UPDATE events SET max_participants=6 WHERE id=$1',[event])
    const register = async user => {
      await actor(user)
      return scalar("INSERT INTO event_participants(event_id,user_id,companions) VALUES ($1,$2,ARRAY['Friend']) RETURNING roster_id",[event,user])
    }
    const alice = await register(ids.alice)
    const bob = await register(ids.bob)
    const owner = draft => scalar('SELECT trip_day($1,$2)',[event,draft ?? null])
    const mine = () => scalar('SELECT my_trip_bus($1)',[event])
    const count = (id,draft) => scalar('SELECT bus_checklist($1,$2,$3)',[event,id,draft ?? null])
    const draft = trip => ({revision:trip.revision,token:crypto.randomUUID(),roster:trip.people.map(p=>p.id),
      current:trip.current,history:[],buses:trip.buses})
    const bus = (name,id) => ({id:crypto.randomUUID(),name,members:[id+':1',id+':2'],lead:id+':1',
      current:{name:'Départ',departure:'',present:[]}})
    const a = bus('A',alice), b = bus('B',bob)
    assert.equal(await mine(),null)
    await actor(ids.manager)
    const initial = draft(await owner())
    await assert.rejects(owner({...initial,buses:[{...a,lead:alice+':2'},b]}),/Invalid bus lead/)
    await assert.rejects(owner({...initial,buses:[{...a,lead:bob+':1'},b]}),/Invalid bus lead/)
    await owner({...initial,buses:[a,b]})
    await actor(ids.alice)
    assert.equal((await mine()).id,a.id)
    await assert.rejects(owner(),/Organizer required/)
    await assert.rejects(count(b.id),/Bus access revoked/)
    const first = await count(a.id)
    assert.deepEqual(first.people.map(p=>p.id),a.members)
    assert.equal(JSON.stringify(first).includes(bob),false)
    await assert.rejects(count(a.id,{...draft(first),current:changePresence(first.current,b.lead)}),/Invalid bus checklist/)
    await actor(ids.bob)
    const second = await count(b.id)
    await actor(ids.alice)
    const update = {...draft(first),current:changePresence(first.current,a.members[1])}
    const saved = await count(a.id,update)
    assert.equal(saved.conflict,false)
    assert.equal((await count(a.id,update)).conflict,false)
    assert.equal((await count(a.id,draft(first))).conflict,true)
    await actor(ids.bob)
    const other = await count(b.id,{...draft(second),current:changePresence(second.current,b.lead)})
    assert.equal(other.conflict,false)
    await actor(ids.alice)
    const archived = await count(a.id,nextStop(draft(saved),'Retour','18:00'))
    assert.equal(archived.conflict,false)
    await actor(ids.manager)
    const live = await owner()
    assert.equal(live.history[0].busId,a.id)
    assert.deepEqual(live.history[0].present,[a.members[1]])
    assert.deepEqual(live.buses[1].current.present,[b.lead])
    await owner({...draft(live),buses:[{...live.buses[0],lead:null},live.buses[1]]})
    await actor(ids.alice)
    assert.equal(await mine(),null)
    await assert.rejects(count(a.id,draft(archived)),/Bus access revoked/)
    await actor(ids.bob)
    await db.query("UPDATE event_participants SET status='cancelled' WHERE event_id=$1 AND user_id=$2",[event,ids.bob])
    assert.equal(await mine(),null)
    await assert.rejects(count(b.id),/Bus access revoked/)
  } finally { await db.close() }
})

test('organizer edits preserve independent lead changes and reject conflicting ones', () => {
  const current = { name:'Départ', departure:'', present:[] }
  const roster = ['a:1','b:1']
  const buses = roster.map(id=>({id,lead:id,members:[id],current}))
  const original = {revision:'one',buses,current,people:roster.map(id=>({id}))}
  const draft = {revision:'one',current,roster,history:[],buses:[{...buses[0],current:changePresence(current,'a:1')},buses[1]]}
  const remote = {...original,revision:'two',buses:[buses[0],{...buses[1],current:changePresence(current,'b:1')}]}
  const result = mergeBusChanges(original,draft,remote)
  assert.deepEqual(result.buses.map(b=>b.current.present),[['a:1'],['b:1']])
  assert.equal(result.revision,'two')
  const reassigned = assignBus(draft,['b:1'],'a:1')
  assert.equal(reassigned.buses[1].lead,null)
  assert.equal(mergeBusChanges(original,reassigned,remote),null)
})
