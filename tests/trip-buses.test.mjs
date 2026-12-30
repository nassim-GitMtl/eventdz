import test from 'node:test'
import assert from 'node:assert/strict'
import { assignBus, busRoster, nextStop, setStop, changePresence } from '../src/lib/trip-day.ts'

test('group assignment, individual moves, offline bus resets and returning to unassigned', () => {
  const roster = ['family:1','family:2','friend:1']
  const current = {name:'Départ',departure:'',present:[]}
  const buses = ['A','B'].map(id=>({id,name:id,current,members:[]}))
  let d = {roster,current:{...current,present:roster},buses,history:[]}
  d = assignBus(d,roster.slice(0,2),'A')
  assert.deepEqual(d.current.present,['friend:1'])
  assert.deepEqual(busRoster(roster,d.buses,''),['friend:1'])
  d = setStop(d,changePresence(d.buses[0].current,'family:2'),'A')
  d = assignBus(d,['family:2'],'B')
  assert.deepEqual(d.buses[0].current.present,[])
  assert.deepEqual(d.buses[1].current.present,[])
  d = setStop(d,changePresence(d.buses[1].current,'family:2'),'B')
  d = nextStop(d,'Retour','17:00','A')
  assert.deepEqual(d.history[0].members,['family:1'])
  assert.equal(d.history[0].busId,'A')
  assert.deepEqual(d.buses[1].current.present,['family:2'])
  d = assignBus(d,roster.slice(0,2),'B')
  assert.deepEqual(d.buses[1].current.present,['family:2'])
  d = assignBus(d,['family:2'],'')
  assert.deepEqual(d.buses[1].current.present,[])
  assert.deepEqual(busRoster(roster,d.buses,''),['family:2','friend:1'])
})
