import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

const rls = /row-level security|violates/

test('members who attended rate the organizer once the outing is over, and the average follows', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const asWorker = async () => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)") }
    await asWorker()
    await db.query('INSERT INTO organizer_profiles (user_id) VALUES ($1)', [ids.manager])

    // Alice gets the only seat, Bob lands on the waiting list.
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])
    await actor(ids.bob)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.bob])
    assert.equal(await scalar('SELECT status::text FROM event_participants WHERE user_id = $1', [ids.bob]), 'waitlisted')

    const review = (reviewer, { reviewee = ids.manager, rating = 4, organizer = true } = {}) =>
      db.query(`INSERT INTO reviews (event_id, reviewer_id, reviewee_id, rating, comment, tags, is_organizer_review, created_at)
        VALUES ($1, $2, $3, $4, '  Très bien encadré  ', ARRAY['Ponctuel'], $5, '2020-01-01')`, [ids.free, reviewer, reviewee, rating, organizer])

    await actor(ids.alice)
    await assert.rejects(review(ids.alice), rls, 'not before the outing')

    await asWorker()
    await db.query("UPDATE events SET start_date = now() - interval '3 days', end_date = now() - interval '2 days' WHERE id = $1", [ids.free])

    await actor(ids.alice)
    await assert.rejects(review(ids.alice, { reviewee: ids.bob }), rls, 'only the organizer of that outing')
    await assert.rejects(review(ids.alice, { organizer: false }), rls)
    await assert.rejects(review(ids.bob), rls, 'never in someone else’s name')
    await review(ids.alice)
    await assert.rejects(review(ids.alice), /duplicate key|unique/, 'one review per outing')
    const [saved] = (await db.query('SELECT comment, created_at > now() - interval \'1 minute\' AS fresh, updated_at FROM reviews')).rows
    assert.deepEqual(saved, { comment: 'Très bien encadré', fresh: true, updated_at: null }, 'trimmed, dated by the server')

    await actor(ids.bob)
    await assert.rejects(review(ids.bob), rls, 'the waiting list did not attend')
    assert.equal((await db.query('UPDATE reviews SET rating = 1')).affectedRows, 0, 'cannot touch another member’s review')
    assert.equal((await db.query('DELETE FROM reviews')).affectedRows, 0)

    await actor(ids.manager)
    await assert.rejects(review(ids.manager), rls, 'organizers do not rate themselves')
    const [notice] = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'new_review'")).rows
    assert.deepEqual(notice, { title: 'Nouvel avis : 4 sur 5', body: 'Un participant a donné son avis sur « Sortie test ».', data: { event_id: ids.free, review: true } })

    const stats = async () => {
      await asWorker()
      return (await db.query('SELECT average_rating::text AS average, total_reviews AS total FROM organizer_profiles WHERE user_id = $1', [ids.manager])).rows[0]
    }
    assert.deepEqual(await stats(), { average: '4.00', total: 1 })

    await actor(ids.alice)
    await db.query("UPDATE reviews SET rating = 2, comment = '' WHERE reviewer_id = $1", [ids.alice])
    assert.equal(await scalar('SELECT comment IS NULL AND updated_at IS NOT NULL FROM reviews'), true)
    await assert.rejects(db.query('UPDATE reviews SET event_id = $1', [ids.paid]), /Only the rating, tags and comment/)
    await assert.rejects(db.query("UPDATE reviews SET tags = ARRAY['a','b','c','d','e','f','g']"), /reviews_tags_count/)
    assert.deepEqual(await stats(), { average: '2.00', total: 1 })

    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false)")
    await db.exec('SET ROLE anon')
    assert.equal(await scalar('SELECT count(*)::int FROM reviews'), 1, 'anyone can read reviews')

    await actor(ids.alice)
    await db.query('DELETE FROM reviews')
    assert.deepEqual(await stats(), { average: '0.00', total: 0 })

    await asWorker()
    await db.query("UPDATE events SET start_date = now() - interval '32 days', end_date = now() - interval '31 days' WHERE id = $1", [ids.free])
    await actor(ids.alice)
    await assert.rejects(review(ids.alice), rls, 'the window closes after 30 days')
  } finally {
    await db.close()
  }
})

test('the morning after an outing, members who attended are asked for a review once', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const asWorker = async () => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)") }
    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.alice])
    await actor(ids.bob)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.bob])
    await assert.rejects(db.query('SELECT queue_review_requests()'), /permission denied|Worker access required/)

    await asWorker()
    await db.query("UPDATE events SET start_date = now() - interval '2 hours', end_date = now() - interval '1 minute' WHERE id = $1", [ids.free])
    await db.query('SELECT queue_event_reminders()')
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'review_request'"), 0, 'not the evening it ends')

    await db.query("UPDATE events SET start_date = now() - interval '3 days', end_date = now() - interval '2 days' WHERE id = $1", [ids.free])
    await db.query('SELECT queue_event_reminders()')
    await db.query('SELECT queue_event_reminders()')
    const requests = (await db.query("SELECT user_id, title, body, data FROM notifications WHERE type = 'review_request'")).rows
    assert.equal(requests.length, 1, 'once, and only to the member who attended')
    assert.deepEqual(requests[0], {
      user_id: ids.alice, title: 'Comment s’est passée la sortie ?',
      body: 'Donnez votre avis sur « Sortie test ». Il aide les autres membres à choisir leurs sorties.',
      data: { event_id: ids.free, review: true },
    })

    // Someone who already left a review is not asked.
    await db.query('DELETE FROM review_request_deliveries')
    await actor(ids.alice)
    await db.query('INSERT INTO reviews (event_id, reviewer_id, reviewee_id, rating) VALUES ($1, $2, $3, 5)', [ids.free, ids.alice, ids.manager])
    await asWorker()
    assert.equal(await scalar('SELECT queue_review_requests()'), 0)

    // Outings that ended over a week ago are never picked up.
    await db.query('DELETE FROM review_request_deliveries')
    await db.query("UPDATE events SET start_date = now() - interval '9 days', end_date = now() - interval '8 days' WHERE id = $1", [ids.free])
    assert.equal(await scalar('SELECT queue_review_requests()'), 0)
  } finally {
    await db.close()
  }
})
