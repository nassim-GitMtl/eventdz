import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshDatabase, ids } from './db-setup.mjs'

const carol = '00000000-0000-0000-0000-0000000000c1'
const spaces = text => text.replace(/\s/g, ' ')

async function asService(db) {
  await db.exec('RESET ROLE')
  await db.query("SELECT set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'service_role', false)")
}

async function addCarol(db) {
  await asService(db)
  await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [carol, 'carol@example.test', { full_name: 'Carol', phone: '0551000009' }])
}

// A paid outing at 12 000 DA with room for ten; Alice is registered (approved, nothing paid).
async function paidOuting() {
  const env = await freshDatabase()
  await asService(env.db)
  await env.db.query('UPDATE events SET max_participants = 10, price = 12000 WHERE id = $1', [ids.paid])
  await env.actor(ids.alice)
  const reg = await env.scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.paid, ids.alice])
  await env.actor(ids.manager)
  const join = async user => { await env.actor(user); const id = await env.scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.paid, user]); await env.actor(ids.manager); return id }
  const registration = id => env.db.query('SELECT status, payment_status, amount_paid::float AS amount_paid FROM event_participants WHERE id = $1', [id]).then(r => r.rows[0])
  const record = (id, amount, method = 'cash', note = null) => env.scalar('SELECT (record_payment($1, $2, $3, $4)).id', [id, amount, method, note])
  return { ...env, reg, join, registration, record }
}

test('organizer records a partial then a full payment', async () => {
  const { db, actor, reg, registration, record } = await paidOuting()
  try {
    const first = await record(reg, 5000, 'cash', 'acompte')
    const row = (await db.query('SELECT status, recorded_by, note, amount::float AS amount FROM payments WHERE id = $1', [first])).rows[0]
    assert.deepEqual(row, { status: 'confirmed', recorded_by: ids.manager, note: 'acompte', amount: 5000 })
    assert.deepEqual(await registration(reg), { status: 'approved', payment_status: 'pending', amount_paid: 5000 })
    await record(reg, 7000, 'baridimob')
    assert.deepEqual(await registration(reg), { status: 'confirmed', payment_status: 'confirmed', amount_paid: 12000 })
    await actor(ids.alice)
    const notes = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'payment_recorded' ORDER BY created_at")).rows
    assert.equal(notes.length, 2)
    assert.ok(notes.every(n => n.title === 'Paiement enregistré'))
    assert.equal(spaces(notes[0].body), '5 000 DA reçus pour « Sortie test ». Reste : 7 000 DA.')
    assert.match(spaces(notes[1].body), /^7 000 DA reçus pour « Sortie test »\. Votre place est confirmée\.$/)
    assert.deepEqual(notes[0].data, { event_id: ids.paid, payment: true })
  } finally { await db.close() }
})

test('refuses outsiders, free outings, unaccepted members and overpayment', async () => {
  const { db, actor, scalar, reg, record } = await paidOuting()
  try {
    await actor(ids.bob)
    await assert.rejects(record(reg, 100), /Only the organizer can manage payments/)
    await actor(ids.alice)
    const freeReg = await scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.free, ids.alice])
    await actor(ids.manager)
    await assert.rejects(record(freeReg, 100), /Free outing/)
    await asService(db)
    await db.query('UPDATE events SET requires_approval = true WHERE id = $1', [ids.paid])
    await actor(ids.bob)
    const pending = await scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.paid, ids.bob])
    await actor(ids.manager)
    await assert.rejects(record(pending, 100), /Registration not accepted/)
    await assert.rejects(record(reg, 13000), /Amount exceeds the rest/)
    await assert.rejects(record(reg, 0), /Invalid amount/)
    await assert.rejects(record(reg, 100, 'stripe'), /Invalid payment method/)
    const pay = await record(reg, 100)
    assert.equal((await db.query('UPDATE payments SET amount = 1 WHERE id = $1', [pay])).affectedRows, 0, 'amounts change only through the functions')
  } finally { await db.close() }
})

test('cancelling drops the confirmation but keeps a checked-in member checked in', async () => {
  const { db, scalar, reg, join, registration, record } = await paidOuting()
  try {
    const pay = await record(reg, 12000)
    await asService(db)
    await db.query("UPDATE events SET start_date = now() + interval '1 hour' WHERE id = $1", [ids.paid])
    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)", [ids.manager])
    await db.exec('SET ROLE authenticated')
    await db.query("UPDATE event_participants SET status = 'checked_in', checked_in_at = now() WHERE id = $1", [reg])
    const seats = await scalar('SELECT current_participants FROM events WHERE id = $1', [ids.paid])
    await db.query('SELECT void_payment($1, $2)', [pay, 'erreur'])
    const voided = (await db.query('SELECT status, voided_at IS NOT NULL AS voided, void_reason FROM payments WHERE id = $1', [pay])).rows[0]
    assert.deepEqual(voided, { status: 'rejected', voided: true, void_reason: 'erreur' })
    assert.deepEqual(await registration(reg), { status: 'checked_in', payment_status: 'pending', amount_paid: 0 })
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id = $1', [ids.paid]), seats)
    await assert.rejects(db.query('SELECT void_payment($1)', [pay]), /Payment already cancelled/)

    const bobReg = await join(ids.bob)
    const bobPay = await record(bobReg, 12000)
    assert.equal((await registration(bobReg)).status, 'confirmed')
    await db.query('SELECT void_payment($1)', [bobPay])
    assert.deepEqual(await registration(bobReg), { status: 'approved', payment_status: 'pending', amount_paid: 0 })
  } finally { await db.close() }
})

test('correcting keeps the history', async () => {
  const { db, scalar, reg, registration, record } = await paidOuting()
  try {
    const old = await record(reg, 5000)
    const fresh = await scalar("SELECT (correct_payment($1, 6000, 'ccp', 'corrigé')).id", [old])
    const rows = (await db.query('SELECT id, status, voided_at IS NOT NULL AS voided, replaces_payment_id, payment_method::text AS method, note FROM payments WHERE participant_id = $1 ORDER BY created_at', [reg])).rows
    assert.deepEqual(rows.find(r => r.id === old), { id: old, status: 'rejected', voided: true, replaces_payment_id: null, method: 'cash', note: null })
    assert.deepEqual(rows.find(r => r.id === fresh), { id: fresh, status: 'confirmed', voided: false, replaces_payment_id: old, method: 'ccp', note: 'corrigé' })
    assert.equal((await registration(reg)).amount_paid, 6000)
    await assert.rejects(db.query("SELECT correct_payment($1, 12001, 'cash')", [fresh]), /Amount exceeds the rest/)
    await assert.rejects(db.query("SELECT correct_payment($1, 100, 'cash')", [old]), /Payment already cancelled/)
  } finally { await db.close() }
})

test('supplements add to the total and never unconfirm', async () => {
  const { db, actor, scalar, reg, registration, record } = await paidOuting()
  try {
    await record(reg, 12000)
    const extra = await scalar("SELECT (add_registration_extra($1, ' Chambre individuelle ', 2000)).id", [reg])
    assert.equal((await registration(reg)).status, 'confirmed')
    assert.equal(await scalar('SELECT label FROM registration_extras WHERE id = $1', [extra]), 'Chambre individuelle')
    await assert.rejects(db.query("SELECT add_registration_extra($1, '  ', 100)", [reg]), /Invalid label/)
    await assert.rejects(db.query('SELECT add_registration_extra($1, $2, 100)', [reg, 'x'.repeat(81)]), /Invalid label/)
    await assert.rejects(db.query("SELECT add_registration_extra($1, 'Sac', 0)", [reg]), /Invalid amount/)
    await actor(ids.alice)
    assert.equal(await scalar('SELECT count(*)::int FROM registration_extras'), 1, 'the member sees her supplement')
    await assert.rejects(db.query("SELECT add_registration_extra($1, 'Sac', 100)", [reg]), /Only the organizer/)
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM registration_extras'), 0, 'others do not')
    await asService(db)
    assert.equal(Number(await scalar('SELECT payment_rest($1)', [reg])), 2000)
    await actor(ids.manager)
    const extraPay = await record(reg, 2000)
    await assert.rejects(db.query('SELECT remove_registration_extra($1)', [extra]), /Extra already paid/)
    await db.query('SELECT void_payment($1)', [extraPay])
    await db.query('SELECT remove_registration_extra($1)', [extra])
    assert.equal(await scalar('SELECT removed_at IS NOT NULL FROM registration_extras WHERE id = $1', [extra]), true)
    await assert.rejects(db.query('SELECT remove_registration_extra($1)', [extra]), /Extra not found/)
    assert.equal((await registration(reg)).status, 'confirmed')
    await actor(ids.alice)
    const [note] = (await db.query("SELECT title, body FROM notifications WHERE type = 'payment_extra'")).rows
    assert.equal(note.title, 'Supplément ajouté')
    assert.equal(spaces(note.body), '« Chambre individuelle » : 2 000 DA pour « Sortie test ».')
  } finally { await db.close() }
})

test('manual reminders: once per 12 hours, never when nothing is owed', async () => {
  const { db, actor, reg, record } = await paidOuting()
  try {
    await db.query('SELECT send_payment_reminder($1)', [reg])
    await assert.rejects(db.query('SELECT send_payment_reminder($1)', [reg]), /Reminder already sent recently/)
    await actor(ids.alice)
    const [note] = (await db.query("SELECT title, body, data FROM notifications WHERE type = 'payment_reminder'")).rows
    assert.equal(note.title, 'Paiement à régler')
    assert.equal(spaces(note.body), 'L’organisateur vous rappelle « Sortie test » : il reste 12 000 DA à régler.')
    assert.deepEqual(note.data, { event_id: ids.paid, payment: true })
    await asService(db)
    await db.query("UPDATE payment_reminder_log SET sent_at = now() - interval '13 hours'")
    await actor(ids.manager)
    await db.query('SELECT send_payment_reminder($1)', [reg])
    await record(reg, 12000)
    await asService(db)
    await db.query('DELETE FROM payment_reminder_log')
    await actor(ids.manager)
    await assert.rejects(db.query('SELECT send_payment_reminder($1)', [reg]), /Nothing left to pay/)
    await asService(db)
    await db.query("UPDATE events SET start_date = now() - interval '32 days', end_date = now() - interval '31 days' WHERE id = $1", [ids.paid])
    await actor(ids.manager)
    await assert.rejects(db.query('SELECT send_payment_reminder($1)', [reg]), /Outing closed for payments/)
  } finally { await db.close() }
})

test('bulk reminders skip the paid and the recently reminded', async () => {
  const { db, actor, scalar, join, record } = await paidOuting()
  try {
    const bobReg = await join(ids.bob)
    await record(bobReg, 12000)
    await addCarol(db)
    const carolReg = await join(carol)
    await asService(db)
    await db.query("INSERT INTO payment_reminder_log (participant_id, sent_at) VALUES ($1, now() - interval '1 hour')", [carolReg])
    await actor(ids.manager)
    assert.deepEqual(await scalar('SELECT send_payment_reminders($1)', [ids.paid]), { sent: 1, skipped: 1 })
    await actor(ids.bob)
    await assert.rejects(db.query('SELECT send_payment_reminders($1)', [ids.paid]), /Only the organizer/)
  } finally { await db.close() }
})

test('proofs ask for the rest and accepting sums the ledger', async () => {
  const { db, actor, scalar, reg, join, registration, record } = await paidOuting()
  try {
    const bobReg = await join(ids.bob)
    await record(reg, 5000)
    await record(bobReg, 5000)
    await asService(db)
    for (const user of [ids.alice, ids.bob]) await db.query("INSERT INTO storage.objects (bucket_id, name) VALUES ('payment-proofs', $1)", [`${user}/${ids.paid}/x.png`])
    await actor(ids.alice)
    await db.query('SELECT submit_payment_proof($1, $2)', [reg, `${ids.alice}/${ids.paid}/x.png`])
    await actor(ids.bob)
    await db.query('SELECT submit_payment_proof($1, $2)', [bobReg, `${ids.bob}/${ids.paid}/x.png`])
    await asService(db)
    assert.equal(Number(await scalar("SELECT amount FROM payments WHERE participant_id = $1 AND status = 'proof_uploaded'", [reg])), 7000)
    await actor(ids.manager)
    await db.query('SELECT review_payment($1, true)', [reg])
    assert.deepEqual(await registration(reg), { status: 'confirmed', payment_status: 'confirmed', amount_paid: 12000 })
    await db.query('SELECT review_payment($1, false)', [bobReg])
    assert.deepEqual(await registration(bobReg), { status: 'approved', payment_status: 'rejected', amount_paid: 5000 })
  } finally { await db.close() }
})

test('the organizer lists only their own outings', async () => {
  const { db, actor, scalar, reg } = await paidOuting()
  try {
    await addCarol(db)
    await db.query("UPDATE profiles SET role = 'organizer' WHERE user_id = $1", [ids.bob])
    const bobEvent = await scalar(`INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status, max_participants, pricing_type, price, payment_methods)
      VALUES ($1, 'Autre sortie', 'autre-sortie', 'Test', now() + interval '1 day', now() + interval '2 days', 'published', 5, 'paid', 50, ARRAY['cash']::payment_method[]) RETURNING id`, [ids.bob])
    await actor(carol)
    await db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [bobEvent, carol])
    await actor(ids.manager)
    const list = await scalar('SELECT get_organizer_registrations()')
    assert.deepEqual(list.map(r => r.id), [reg])
    assert.equal(list[0].profile.full_name, 'Alice')
    assert.equal(list[0].profile.phone, '0551000002')
    assert.equal(list[0].event.title, 'Sortie test')
    assert.equal(Number(list[0].event.price), 12000)
    assert.equal(Number(list[0].extras_total), 0)
    assert.equal(list[0].last_reminder_at, null)
    assert.equal((await scalar('SELECT get_organizer_registrations($1)', [ids.paid])).length, 1)
    await assert.rejects(db.query('SELECT get_organizer_registrations($1)', [bobEvent]), /Only the organizer/)
    await actor(ids.alice)
    await assert.rejects(db.query('SELECT get_organizer_registrations()'), /Only the organizer/)
  } finally { await db.close() }
})
