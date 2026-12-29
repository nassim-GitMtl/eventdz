import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { freshDatabase, ids } from './db-setup.mjs'

const carol = '00000000-0000-0000-0000-0000000000c1'

async function asService(db) {
  await db.exec('RESET ROLE')
  await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'service_role', false)")
}

test('sign-up keeps a valid phone and drops an invalid one', async () => {
  const { db, scalar } = await freshDatabase()
  try {
    await asService(db)
    const accounts = [
      ['00000000-0000-0000-0000-0000000000a1', { full_name: 'Nadia', phone: '+213 661 23 45 67' }],
      ['00000000-0000-0000-0000-0000000000a2', { name: 'Google Name', phone: 'abc' }],
      ['00000000-0000-0000-0000-0000000000a3', {}],
    ]
    for (const [id, meta] of accounts) await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [id, `${id.slice(-2)}@example.test`, meta])
    const row = id => db.query('SELECT full_name, phone FROM public.profiles WHERE user_id = $1', [id]).then(r => r.rows[0])
    assert.deepEqual(await row(accounts[0][0]), { full_name: 'Nadia', phone: '0661234567' })
    assert.deepEqual(await row(accounts[1][0]), { full_name: 'Google Name', phone: null })
    assert.deepEqual(await row(accounts[2][0]), { full_name: 'Utilisateur', phone: null })
    assert.equal(await scalar('SELECT phone FROM public.profiles WHERE user_id = $1', [ids.alice]), '0551000002', 'fixtures sign up with a phone')
  } finally { await db.close() }
})

test('joining an outing needs a phone on the profile', async () => {
  const { db, actor } = await freshDatabase()
  try {
    await asService(db)
    await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [carol, 'carol@example.test', { full_name: 'Carol' }])
    await actor(carol)
    await assert.rejects(db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, carol]), /Phone number required/)
    await db.query("UPDATE profiles SET phone = '0551234567' WHERE user_id = $1", [carol])
    const joined = (await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING status', [ids.free, carol])).rows[0]
    assert.equal(joined.status, 'approved')
  } finally { await db.close() }
})

test('rejoining needs a phone too', async () => {
  const { db, actor } = await freshDatabase()
  try {
    await actor(ids.alice)
    const first = (await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.free, ids.alice])).rows[0]
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [first.id])
    await db.query('UPDATE profiles SET phone = NULL WHERE user_id = $1', [ids.alice])
    await assert.rejects(db.query('SELECT rejoin_event($1)', [ids.free]), /Phone number required/)
  } finally { await db.close() }
})

test('the organizer sees social links; the public never does', async () => {
  const { db, actor } = await freshDatabase()
  try {
    await actor(ids.alice)
    await db.query("UPDATE profiles SET instagram = 'https://www.instagram.com/alice', facebook = 'https://www.facebook.com/alice' WHERE user_id = $1", [ids.alice])
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])
    await actor(ids.manager)
    const list = (await db.query('SELECT public.get_event_participants($1) AS list', [ids.free])).rows[0].list
    assert.equal(list[0].profile.instagram, 'https://www.instagram.com/alice')
    assert.equal(list[0].profile.facebook, 'https://www.facebook.com/alice')
    assert.equal(list[0].profile.phone, '0551000002')
    await db.exec('RESET ROLE')
    const columns = (await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'public_profiles'")).rows.map(r => r.column_name)
    for (const hidden of ['phone', 'instagram', 'facebook']) assert.ok(!columns.includes(hidden), `public_profiles hides ${hidden}`)
    await actor(ids.bob)
    await assert.rejects(db.query('SELECT public.get_event_participants($1)', [ids.free]), /Only the organizer/)
  } finally { await db.close() }
})

test('profiles refuse malformed phones and social links', async () => {
  const { db, actor } = await freshDatabase()
  try {
    await actor(ids.alice)
    for (const [column, value] of [['instagram', 'https://evil.com/x'], ['facebook', 'http://www.facebook.com/x'], ['phone', 'abc']])
      await assert.rejects(db.query(`UPDATE profiles SET ${column} = $1 WHERE user_id = $2`, [value, ids.alice]), /violates check constraint/, column)
  } finally { await db.close() }
})

test('join errors read in French', async () => {
  const source = await readFile(new URL('../src/services/events.ts', import.meta.url), 'utf8')
  assert.match(source, /\/Phone number required\/i/)
  assert.match(source, /Ajoutez votre numéro de téléphone/)
})
