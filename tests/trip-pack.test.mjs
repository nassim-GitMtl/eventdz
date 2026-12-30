import test from 'node:test'
import assert from 'node:assert/strict'
import { makePack,packKey,clearPack,cleanPacks,noteKey } from '../src/lib/trip-pack.ts'

test('device packs exclude credentials and clear contacts and drafts on logout, account changes and expiry',()=>{
  const storage = {getItem(k){return this[k] ?? null},removeItem(k){delete this[k]}}
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  const event={id:'outing',organizer_id:'a',end_date:new Date(Date.now()+86400000).toISOString()}
  const pack=makePack(event,[{profile:{full_name:'Ali',phone:'0551000001',email:'private'},ticket_token:'private',emergency_contact_name:'Sara'}],{buses:[]})
  assert.equal(JSON.stringify(pack).includes('private'),false)
  const key=packKey(event)
  const save=()=>{storage[key]=JSON.stringify(pack);storage[noteKey(event,'announcement')]='note'}
  save()
  cleanPacks('a')
  assert.equal(JSON.parse(storage[key]).rows[0].emergency_contact_name,'Sara')
  cleanPacks('b')
  assert.equal(storage[key],undefined)
  assert.equal(storage[noteKey(event,'announcement')],undefined)
  save();cleanPacks();assert.equal(storage[key],undefined)
  pack.event.end_date='2020-01-01'
  save();cleanPacks('a');assert.equal(storage[key],undefined)
  save();clearPack(key);assert.equal(storage[key],undefined)
})
