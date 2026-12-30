import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('members follow organizers privately and hear about their new outings', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    // These alerts need more outings than the two already published in the fixture.
    await actor(ids.manager)
    await db.query("SELECT billing('trial')")
    await actor(ids.alice)
    await db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.alice, ids.manager])
    await assert.rejects(db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.alice, ids.bob]), /row-level security/, 'only organizers can be followed')
    await assert.rejects(db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.bob, ids.manager]), /row-level security/, 'nobody follows on behalf of someone else')
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM organizer_follows'), 0, 'follows are private')
    assert.equal(await scalar('SELECT organizer_follower_count($1)', [ids.manager]), 1, 'the count is public')

    await actor(ids.manager)
    const draft = await scalar(`INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status, wilaya_id)
      VALUES ($1, 'Santa Cruz au coucher du soleil', 'santa-cruz', 'Test', '2030-01-16T15:00:00Z', '2030-01-16T19:30:00Z', 'draft', 31) RETURNING id`, [ids.manager])
    await actor(ids.alice)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'followed_organizer_published'"), 0, 'drafts are not announced')
    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    await db.query("UPDATE events SET status = 'published' WHERE id = $1", [draft])
    await actor(ids.alice)
    const alert = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'followed_organizer_published'")).rows
    assert.equal(alert.length, 1)
    assert.equal(alert[0].title, 'Nouvelle sortie de Manager')
    assert.equal(alert[0].body, '« Santa Cruz au coucher du soleil » · 16/01 à 16:00', 'time is shown in Algiers')
    assert.equal(alert[0].data.event_id, draft)
    await db.query('DELETE FROM organizer_follows WHERE organizer_id = $1', [ids.manager])
    assert.equal(await scalar('SELECT organizer_follower_count($1)', [ids.manager]), 0)
  } finally {
    await db.close()
  }
})

test('participants are told what changed on a published event, and organizers can send urgent news', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])
    await actor(ids.bob)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.bob])
    const updates = async (who) => { await actor(who); return (await db.query("SELECT type, title, body FROM notifications WHERE type IN ('event_updated', 'event_cancelled') ORDER BY created_at, id")).rows }

    await actor(ids.manager)
    await db.query("UPDATE events SET description = 'Plus de détails' WHERE id = $1", [ids.free])
    assert.equal((await updates(ids.alice)).length, 0, 'a description edit is not worth a notification')

    await actor(ids.manager)
    await db.query(`UPDATE events SET meeting_point = 'Parking de la chapelle Santa Cruz',
      start_date = '2030-02-01T15:00:00Z', end_date = '2030-02-01T19:00:00Z' WHERE id = $1`, [ids.free])
    let alice = await updates(ids.alice)
    assert.equal(alice.length, 1)
    assert.equal(alice[0].title, 'Changement : Sortie test')
    assert.equal(alice[0].body, 'Nouvel horaire : 01/02 à 16:00 – 20:00 · Nouveau point de rendez-vous : Parking de la chapelle Santa Cruz')
    assert.equal((await updates(ids.bob)).length, 1, 'the waitlist hears it too')

    await actor(ids.manager)
    await db.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [ids.free])
    alice = await updates(ids.alice)
    assert.equal(alice.at(-1).type, 'event_cancelled')
    assert.match(alice.at(-1).body, /annulé/)

    await actor(ids.manager)
    await db.query(`INSERT INTO notifications (user_id, type, title, body, data) VALUES ($1, 'urgent_announcement', 'Urgent', 'Départ avancé', $2)`, [ids.alice, { event_id: ids.free }])
    await assert.rejects(db.query(`INSERT INTO notifications (user_id, type, title, body, data) VALUES ($1, 'urgent_announcement', 'Urgent', 'x', $2)`, [ids.alice, { event_id: ids.paid }]), /row-level security/, 'only to their own participants')
    await actor(ids.alice)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'urgent_announcement'"), 1)
  } finally {
    await db.close()
  }
})

test('an organizer announcement pinned in the event chat is not notified twice', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])
    await actor(ids.manager)
    const chat = await scalar("SELECT id FROM chats WHERE event_id = $1 AND type = 'event'", [ids.free])
    assert.ok(chat, 'the event has a group chat')
    const messages = async () => { await actor(ids.alice); return scalar("SELECT count(*)::int FROM notifications WHERE type = 'new_message'") }

    await actor(ids.manager)
    await db.query('INSERT INTO messages (chat_id, sender_id, content, is_announcement) VALUES ($1, $2, $3, true)', [chat, ids.manager, 'Urgent · Départ avancé'])
    assert.equal(await messages(), 0, 'the urgent notice already reached the member')

    await actor(ids.manager)
    await db.query('INSERT INTO messages (chat_id, sender_id, content) VALUES ($1, $2, $3)', [chat, ids.manager, 'À demain'])
    assert.equal(await messages(), 1, 'ordinary messages still notify')

    await actor(ids.alice)
    await db.query('INSERT INTO messages (chat_id, sender_id, content, is_announcement) VALUES ($1, $2, $3, true)', [chat, ids.alice, 'Moi aussi'])
    await actor(ids.manager)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'new_message'"), 1, 'members cannot post silently by flagging their message')
  } finally {
    await db.close()
  }
})

test('a republished outing is announced once, and only to followers it is open to', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    // These alerts need more outings than the two already published in the fixture.
    await actor(ids.manager)
    await db.query("SELECT billing('trial')")
    await actor(ids.alice)
    await db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.alice, ids.manager])
    await actor(ids.bob)
    await db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.bob, ids.manager])
    await db.exec('RESET ROLE')
    await db.query("UPDATE profiles SET gender = 'male' WHERE user_id = $1", [ids.bob])
    await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    const event = await scalar(`INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status, wilaya_id, is_women_only)
      VALUES ($1, 'Randonnée entre femmes', 'rando-femmes', 'Test', '2030-03-02T08:00:00Z', '2030-03-02T14:00:00Z', 'published', 16, true) RETURNING id`, [ids.manager])
    await db.query("UPDATE events SET status = 'draft' WHERE id = $1", [event])
    await db.query("UPDATE events SET status = 'published' WHERE id = $1", [event])
    const count = async (who) => { await actor(who); return scalar("SELECT count(*)::int FROM notifications WHERE type = 'followed_organizer_published'") }
    assert.equal(await count(ids.alice), 1, 'publishing again does not alert twice')
    assert.equal(await count(ids.bob), 0, 'a women-only outing is not sent to men')
  } finally {
    await db.close()
  }
})
