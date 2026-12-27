import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

test('members who still owe a payment are reminded once, the day before the deadline', async () => {
  const { db, actor, scalar } = await freshDatabase()
  try {
    const asWorker = async () => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.role', 'service_role', false)") }
    await asWorker()
    // Starts in 60 hours; payment is due 48 hours before, so in 12 hours.
    await db.query("UPDATE events SET payment_deadline_hours = 48, start_date = now() + interval '60 hours', end_date = now() + interval '64 hours' WHERE id = $1", [ids.paid])
    await assert.rejects(db.query('UPDATE events SET payment_deadline_hours = 0 WHERE id = $1', [ids.paid]), /check constraint/)

    await actor(ids.alice)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.paid, ids.alice])
    await assert.rejects(db.query('SELECT queue_payment_reminders()'), /permission denied|Worker access required/)

    await asWorker()
    assert.equal(await scalar('SELECT queue_event_reminders()'), 1, 'the regular reminder job sends it')
    assert.equal(await scalar('SELECT queue_event_reminders()'), 0, 'only once')
    await actor(ids.manager)
    await db.query("UPDATE event_participants SET payment_status = 'proof_uploaded' WHERE user_id = $1", [ids.alice])
    await asWorker()
    await db.query('DELETE FROM payment_reminder_deliveries')
    assert.equal(await scalar('SELECT queue_payment_reminders()'), 0, 'not once proof is sent')

    await actor(ids.alice)
    const [reminder] = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'payment_reminder'")).rows
    assert.equal(reminder.title, 'Paiement à régler')
    assert.match(reminder.body, /^Réglez « .+ » avant le \d{2}\/\d{2} à \d{2}:\d{2} pour garder votre place\.$/)
    assert.deepEqual(reminder.data, { event_id: ids.paid, payment: true })
  } finally {
    await db.close()
  }
})
