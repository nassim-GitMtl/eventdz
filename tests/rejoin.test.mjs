import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('a member who cancelled can register again, within capacity and without payment shortcuts', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const seats = eventId => scalar('SELECT current_participants FROM events WHERE id = $1', [eventId])

    await actor(ids.alice)
    const first = (await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id, status', [ids.free, ids.alice])).rows[0]
    assert.equal(first.status, 'approved')
    assert.equal(await seats(ids.free), 1)
    await assert.rejects(db.query('SELECT rejoin_event($1)', [ids.free]), /Only a cancelled registration/)
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [first.id])
    assert.equal(await seats(ids.free), 0, 'cancelling frees the seat')
    await assert.rejects(db.query("UPDATE event_participants SET status = 'approved' WHERE id = $1", [first.id]), /Only the organizer/, 'direct reopening stays blocked')

    await actor(ids.bob)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.bob])
    await assert.rejects(db.query('SELECT rejoin_event($1)', [ids.free]), /Only a cancelled registration/)

    await actor(ids.alice)
    const back = (await db.query("SELECT * FROM rejoin_event($1, NULL, NULL, '  Je reviens  ')", [ids.free])).rows[0]
    assert.equal(back.id, first.id, 'the same registration row is reused')
    assert.equal(back.status, 'waitlisted', 'Bob took the only seat, so Alice waits')
    assert.equal(back.notes, 'Je reviens')
    assert.equal(await seats(ids.free), 1)
    assert.equal(await scalar("SELECT current_setting('eventdz.rejoin_registration', true)"), '', 'the bypass does not outlive the call')

    const paid = (await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.paid, ids.alice])).rows[0]
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [paid.id])
    await actor(ids.manager)
    await db.exec('RESET ROLE')
    await db.query('UPDATE event_participants SET amount_paid = 100 WHERE id = $1', [paid.id])
    await actor(ids.alice)
    await assert.rejects(db.query('SELECT rejoin_event($1)', [ids.paid]), /payment is still attached/)
    await actor(ids.manager)
    await db.exec('RESET ROLE')
    await db.query('UPDATE event_participants SET amount_paid = 0 WHERE id = $1', [paid.id])
    await actor(ids.alice)
    const paidAgain = (await db.query('SELECT * FROM rejoin_event($1)', [ids.paid])).rows[0]
    assert.equal(paidAgain.status, 'approved')
    assert.equal(paidAgain.payment_status, 'pending', 'payment starts over')
    assert.equal(await seats(ids.paid), 1)
  } finally {
    await db.close()
  }
})

test('organizers are told about requests, registrations, waitlist entries and returns', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const inbox = async () => {
      await actor(ids.manager)
      return (await db.query("SELECT title, body, data FROM notifications WHERE type = 'registration_received' ORDER BY created_at, id")).rows
    }
    await db.exec('RESET ROLE')
    await db.query('UPDATE events SET requires_approval = true WHERE id = $1', [ids.paid])

    await actor(ids.alice)
    const alice = (await db.query("INSERT INTO event_participants (event_id, user_id, notes) VALUES ($1, $2, 'Je viens en train') RETURNING id", [ids.free, ids.alice])).rows[0]
    await actor(ids.bob)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.free, ids.bob])
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.paid, ids.bob])

    let rows = await inbox()
    // Rows can share a timestamp, so check them by content rather than position.
    assert.deepEqual(rows.map(row => row.title).sort(), ['Inscription en liste d’attente', 'Nouvelle demande à examiner', 'Nouvelle inscription'])
    const aliceAlert = rows.find(row => row.title === 'Nouvelle inscription')
    assert.match(aliceAlert.body, /Alice participe à « Sortie test »\. Message : Je viens en train/)
    assert.equal(aliceAlert.data.manage, true)
    assert.equal(aliceAlert.data.event_id, ids.free)
    assert.match(rows.find(row => row.title === 'Inscription en liste d’attente').body, /Bob attend une place/)

    await actor(ids.alice)
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [alice.id])
    assert.equal((await inbox()).length, 3, 'a cancellation is not reported as a registration')
    await actor(ids.alice)
    await db.query('SELECT * FROM rejoin_event($1)', [ids.free])
    rows = await inbox()
    assert.equal(rows.length, 4, 'a return after cancelling is reported')

    await actor(ids.alice)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'registration_received'"), 0, 'members never see organizer alerts')
  } finally {
    await db.close()
  }
})
