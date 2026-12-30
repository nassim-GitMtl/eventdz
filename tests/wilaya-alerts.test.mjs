import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('members hear about new outings in the wilayas they chose, once', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    // These alerts need more outings than the two already published in the fixture.
    await actor(ids.manager)
    await db.query("SELECT billing('trial')")
    await actor(ids.alice)
    await db.query('INSERT INTO wilaya_alerts (user_id, wilaya_id) VALUES ($1, 31), ($1, 16)', [ids.alice])
    await assert.rejects(db.query('INSERT INTO wilaya_alerts (user_id, wilaya_id) VALUES ($1, 31)', [ids.bob]), /row-level security/, 'nobody subscribes for someone else')
    await actor(ids.bob)
    await db.query('INSERT INTO wilaya_alerts (user_id, wilaya_id) VALUES ($1, 31)', [ids.bob])
    await db.query('INSERT INTO organizer_follows (follower_id, organizer_id) VALUES ($1, $2)', [ids.bob, ids.manager])
    assert.equal(await scalar('SELECT count(*)::int FROM wilaya_alerts'), 1, 'choices are private')

    await actor(ids.manager)
    const insert = (title, wilaya, extra = '') => scalar(`INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status, wilaya_id${extra ? ', is_women_only' : ''})
      VALUES ($1, $2, $3, 'Test', '2030-03-02T08:00:00Z', '2030-03-02T16:00:00Z', 'draft', $4${extra ? ', true' : ''}) RETURNING id`, [ids.manager, title, title.toLowerCase().replace(/\W+/g, '-'), wilaya])
    const oran = await insert('Corniche oranaise', 31)
    const tlemcen = await insert('Lalla Setti', 13)
    const women = await insert('Entre femmes à Oran', 31, 'women')
    await db.exec('RESET ROLE')
    await db.query("UPDATE profiles SET gender = 'male' WHERE user_id = $1", [ids.alice])
    await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    await db.query("UPDATE events SET status = 'published' WHERE id = ANY($1)", [[oran, tlemcen, women]])
    await db.query("UPDATE events SET title = 'Corniche oranaise (bis)' WHERE id = $1", [oran])

    await actor(ids.alice)
    const alice = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'wilaya_new_event'")).rows
    assert.equal(alice.length, 1, 'only Oran, once, and not the women-only outing for a man')
    assert.equal(alice[0].title, 'Nouvelle sortie à Oran')
    assert.equal(alice[0].body, '« Corniche oranaise » · 02/03 à 09:00')
    assert.equal(alice[0].data.event_id, oran)

    await actor(ids.bob)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'wilaya_new_event'"), 0, 'followers already got the organizer alert')
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'followed_organizer_published'"), 3)

    await actor(ids.alice)
    await db.query('DELETE FROM wilaya_alerts WHERE wilaya_id = 31')
    assert.equal(await scalar('SELECT count(*)::int FROM wilaya_alerts'), 1)
  } finally {
    await db.close()
  }
})
