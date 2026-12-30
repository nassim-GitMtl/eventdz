import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { freshDatabase, ids } from './db-setup.mjs'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const as = async ({ db, actor }, id, sql, values) => {
  await actor(id)
  try { return (await db.query(sql, values)).rows } finally { await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.role', 'service_role', false)") }
}

test('a member deletes their account, frees the seat and leaves no personal rows', async t => {
  const ctx = await freshDatabase()
  const { db, scalar } = ctx
  t.after(() => db.close())
  await as(ctx, ids.alice, 'INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2)', [ids.free, ids.alice])
  const chat = await scalar("SELECT id FROM chats WHERE event_id=$1", [ids.free])
  const image = `messages/${chat}/a.png`
  await as(ctx, ids.alice, "INSERT INTO messages(chat_id,sender_id,content,image_url) VALUES ($1,$2,'Image',$3)", [chat, ids.alice, image])
  await db.query(`INSERT INTO storage.objects(bucket_id,name) VALUES ('avatars',$1),('payment-proofs',$2),('message-images',$3),('avatars',$4)`,
    [`avatars/${ids.alice}/a.png`, `${ids.alice}/p.pdf`, image, `avatars/${ids.bob}/b.png`])
  assert.equal(await scalar('SELECT current_participants FROM events WHERE id=$1', [ids.free]), 1)

  const [{ files }] = await as(ctx, ids.alice, 'SELECT delete_my_account() AS files')
  assert.deepEqual(files.map(file => file.name).sort(), [`${ids.alice}/p.pdf`, `avatars/${ids.alice}/a.png`, image].sort())
  for (const [table, column] of [['auth.users', 'id'], ['profiles', 'user_id'], ['event_participants', 'user_id'], ['messages', 'sender_id'], ['notifications', 'user_id']]) {
    assert.equal(await scalar(`SELECT count(*)::int FROM ${table} WHERE ${column}=$1`, [ids.alice]), 0, table)
  }
  assert.equal(await scalar('SELECT current_participants FROM events WHERE id=$1', [ids.free]), 0)
  assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE user_id=$1 AND type='participant_cancelled'", [ids.manager]), 1)
})

test('deleting an organizer cancels upcoming outings and tells participants', async t => {
  const ctx = await freshDatabase()
  const { db, scalar } = ctx
  t.after(() => db.close())
  await as(ctx, ids.alice, 'INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2)', [ids.free, ids.alice])
  await as(ctx, ids.manager, 'SELECT delete_my_account()')
  assert.equal(await scalar('SELECT count(*)::int FROM events'), 0)
  assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE user_id=$1 AND type='event_cancelled'", [ids.alice]), 1)
  assert.equal(await scalar('SELECT count(*)::int FROM chats'), 0)
  assert.equal(await scalar('SELECT count(*)::int FROM profiles WHERE user_id=$1', [ids.alice]), 1)
})

test('administrators, visitors and other accounts are protected; a former reviewer can leave', async t => {
  const ctx = await freshDatabase()
  const { db, scalar } = ctx
  t.after(() => db.close())
  await db.query("UPDATE profiles SET role='admin' WHERE user_id=$1", [ids.bob])
  await assert.rejects(as(ctx, ids.bob, 'SELECT delete_my_account()'), /ACCOUNT_ADMIN/)
  await db.exec('SET ROLE anon')
  await assert.rejects(db.query('SELECT delete_my_account()'), /permission denied/)
  await db.exec('RESET ROLE')
  await db.query("UPDATE profiles SET role='user' WHERE user_id=$1", [ids.bob])
  await db.query("INSERT INTO reports(reporter_id,reason,reviewed_by) VALUES ($1,'Spam',$2)", [ids.alice, ids.bob])
  await as(ctx, ids.bob, 'SELECT delete_my_account()')
  assert.equal(await scalar('SELECT reviewed_by FROM reports'), null)
})

test('a suspended member can still delete their account', async t => {
  const ctx = await freshDatabase()
  t.after(() => ctx.db.close())
  await as(ctx, ids.alice, 'INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2)', [ids.free, ids.alice])
  await ctx.db.query('UPDATE profiles SET is_banned=true WHERE user_id=$1', [ids.alice])
  await as(ctx, ids.alice, 'SELECT delete_my_account()')
  assert.equal(await ctx.scalar('SELECT current_participants FROM events WHERE id=$1', [ids.free]), 0)
})

test('blocking hides messages and alerts, and closes the private conversation both ways', async t => {
  const ctx = await freshDatabase()
  const { db, scalar } = ctx
  t.after(() => db.close())
  await as(ctx, ids.alice, 'INSERT INTO event_participants(event_id,user_id) VALUES ($1,$2)', [ids.free, ids.alice])
  const registration = await scalar('SELECT id FROM event_participants')
  const group = await scalar("SELECT id FROM chats WHERE type='event'")
  await as(ctx, ids.manager, "SELECT message_participant($1,'Bonjour')", [registration])
  const direct = await scalar("SELECT id FROM chats WHERE type='direct'")
  const visible = async id => (await as(ctx, id, 'SELECT id FROM messages')).length
  assert.equal(await visible(ids.alice), 1)

  await assert.rejects(as(ctx, ids.alice, 'INSERT INTO user_blocks(blocker_id,blocked_id) VALUES ($1,$1)', [ids.alice]))
  await assert.rejects(as(ctx, ids.alice, 'INSERT INTO user_blocks(blocker_id,blocked_id) VALUES ($1,$2)', [ids.bob, ids.alice]))
  await as(ctx, ids.alice, 'INSERT INTO user_blocks(blocker_id,blocked_id) VALUES ($1,$2)', [ids.alice, ids.manager])
  assert.equal(await visible(ids.alice), 0)
  assert.equal(await visible(ids.manager), 1)
  assert.equal((await as(ctx, ids.manager, 'SELECT * FROM user_blocks')).length, 0)

  const send = (from, chat) => as(ctx, from, "INSERT INTO messages(chat_id,sender_id,content) VALUES ($1,$2,'Test')", [chat, from])
  await assert.rejects(send(ids.manager, direct), /échanger/)
  await assert.rejects(send(ids.alice, direct), /échanger/)
  await assert.rejects(as(ctx, ids.manager, "SELECT message_participant($1,'Encore')", [registration]), /échanger/)
  const alerts = () => scalar("SELECT count(*)::int FROM notifications WHERE user_id=$1 AND type='new_message'", [ids.alice])
  const before = await alerts()
  await send(ids.manager, group)
  assert.equal(await alerts(), before)
  assert.equal(await visible(ids.alice), 0)

  await as(ctx, ids.alice, 'DELETE FROM user_blocks WHERE blocked_id=$1', [ids.manager])
  assert.equal(await visible(ids.alice), 2)
  await send(ids.alice, direct)
})

test('the mobile apps never show or point to subscription purchases', async () => {
  assert.match(await read('src/app/(dashboard)/dashboard/page.tsx'), /href="\/dashboard\/subscription" className="[^"]*in-app:hidden/)
  assert.match(await read('src/app/(dashboard)/dashboard/subscription/page.tsx'), /isAppUserAgent[\s\S]*redirect\('\/dashboard'\)/)
  assert.doesNotMatch(await read('supabase/migrations/202612300009_account_safety.sql'), /Consultez Abonnement/)
})

test('account deletion is reachable from the profile', async () => {
  assert.match(await read('src/app/profile/page.tsx'), /<AccountSafety/)
  assert.doesNotMatch(await read('src/app/(pages)/privacy/page.tsx'), /n’est pas disponible actuellement/)
})
