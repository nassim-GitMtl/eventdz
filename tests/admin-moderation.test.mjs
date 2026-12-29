import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

async function setup() {
  const database = await freshDatabase()
  const { db } = database
  const asWorker = async () => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)") }
  await asWorker()
  await db.query("UPDATE public.profiles SET role = 'admin' WHERE user_id = $1", [ids.bob])
  const review = (eventId, decision, reason = '') => db.query('SELECT public.admin_review_event($1, $2, $3) AS status', [eventId, decision, reason])
  const notices = async (userId, type) => {
    await asWorker()
    return (await db.query('SELECT title, body, data FROM notifications WHERE user_id = $1 AND type = $2 ORDER BY created_at', [userId, type])).rows
  }
  const logs = async () => {
    await asWorker()
    return (await db.query('SELECT admin_id, action_type, target_type, target_id, reason FROM admin_actions ORDER BY created_at')).rows
  }
  return { ...database, asWorker, review, notices, logs }
}

test('only admins moderate; publishing and refusing start from review and tell the organizer', async () => {
  const { db, actor, scalar, asWorker, review, notices, logs } = await setup()
  try {
    await db.query("UPDATE events SET status = 'pending_approval' WHERE id = $1", [ids.free])

    await actor(ids.alice)
    await assert.rejects(review(ids.free, 'publish'), /Administrator access required/)
    await assert.rejects(review(ids.paid, 'cancel', 'Alerte'), /Administrator access required/)
    await asWorker()
    assert.equal(await scalar('SELECT status::text FROM events WHERE id = $1', [ids.free]), 'pending_approval')
    assert.deepEqual(await logs(), [], 'nothing logged for a refused call')

    await actor(ids.bob)
    await assert.rejects(review(ids.free, 'reject', '   '), /A reason is required/)
    await assert.rejects(review(ids.free, 'promote'), /Unknown decision/)
    await assert.rejects(review(ids.paid, 'publish'), /This event is not under review/)
    assert.equal((await review(ids.free, 'publish')).rows[0].status, 'published')
    await assert.rejects(review(ids.free, 'publish'), /This event is not under review/)

    assert.deepEqual(await notices(ids.manager, 'event_approved'), [
      { title: 'Sortie publiée', body: '« Sortie test » est maintenant visible sur EventDZ.', data: { event_id: ids.free } },
    ])

    await db.query("UPDATE events SET status = 'pending_approval' WHERE id = $1", [ids.free])
    await actor(ids.bob)
    assert.equal((await review(ids.free, 'reject', '  Photos manquantes ')).rows[0].status, 'archived')
    await asWorker()
    assert.equal(await scalar('SELECT rejection_reason FROM events WHERE id = $1', [ids.free]), 'Photos manquantes')
    assert.deepEqual(await notices(ids.manager, 'event_rejected'), [
      { title: 'Sortie non publiée', body: '« Sortie test » n’a pas été publiée. Motif : Photos manquantes', data: { event_id: ids.free } },
    ])
    assert.deepEqual((await logs()).map(row => [row.admin_id, row.action_type, row.target_type, row.target_id, row.reason]), [
      [ids.bob, 'approve_event', 'event', ids.free, null],
      [ids.bob, 'reject_event', 'event', ids.free, 'Photos manquantes'],
    ])
  } finally {
    await db.close()
  }
})

test('an admin cancellation says who cancelled and why; an organizer one keeps its wording', async () => {
  const { db, actor, scalar, asWorker, review, notices, logs } = await setup()
  try {
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.paid, ids.alice])
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])

    await actor(ids.bob)
    assert.equal((await review(ids.paid, 'cancel', 'Alerte météo')).rows[0].status, 'cancelled')
    await asWorker()
    assert.equal(await scalar('SELECT status::text FROM events WHERE id = $1', [ids.paid]), 'cancelled')

    const told = { title: 'Sortie annulée : Sortie test', body: 'Annulée par l’équipe EventDZ. Motif : Alerte météo', data: { event_id: ids.paid } }
    assert.deepEqual(await notices(ids.alice, 'event_cancelled'), [told])
    assert.deepEqual(await notices(ids.manager, 'event_cancelled'), [told], 'the organizer hears it too')
    assert.deepEqual((await logs()).map(row => [row.action_type, row.reason]), [['cancel_event', 'Alerte météo']])

    // Same session, later transaction: the admin note must not leak into it.
    await actor(ids.manager)
    await db.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [ids.free])
    const own = (await notices(ids.alice, 'event_cancelled')).filter(row => row.data.event_id === ids.free)
    assert.deepEqual(own.map(row => row.body), ['L’organisateur a annulé cette sortie.'])
  } finally {
    await db.close()
  }
})

test('cancelling needs a published outing that has not ended, and a short reason', async () => {
  const { db, actor, scalar, asWorker, review } = await setup()
  try {
    await actor(ids.bob)
    await assert.rejects(review(ids.paid, 'cancel', '  '), /A reason is required/)
    await assert.rejects(review(ids.paid, 'cancel', 'x'.repeat(1001)), /Moderation reason is too long/)

    await asWorker()
    await db.query("UPDATE events SET status = 'pending_approval' WHERE id = $1", [ids.free])
    await db.query("UPDATE events SET start_date = now() - interval '3 hours', end_date = now() - interval '1 hour' WHERE id = $1", [ids.paid])

    await actor(ids.bob)
    await assert.rejects(review(ids.free, 'cancel', 'Doublon'), /Only published events can be cancelled/)
    await assert.rejects(review(ids.paid, 'cancel', 'Trop tard'), /This event has already ended/)
    await assert.rejects(review('20000000-0000-0000-0000-000000000099', 'cancel', 'Absent'), /Event not found/)

    await asWorker()
    assert.equal(await scalar("SELECT count(*)::int FROM events WHERE status = 'cancelled'"), 0)
  } finally {
    await db.close()
  }
})
