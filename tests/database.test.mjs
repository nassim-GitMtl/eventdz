import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('launch hardening enforces privacy, moderation, capacity and payment authorization', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth; CREATE SCHEMA storage;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$
        SELECT current_setting('request.jwt.claim.role', true) $$;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      CREATE TABLE storage.objects (id uuid DEFAULT gen_random_uuid(), bucket_id text, name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array(name, '/') $$;
    `)
    const schema = (await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))
      .replace(/^CREATE EXTENSION[^;]+;/gm, '').replaceAll('uuid_generate_v4()', 'gen_random_uuid()')
    await db.exec(schema)
    await db.exec(await readFile(new URL('../supabase/seed.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/policies.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/functions.sql', import.meta.url), 'utf8'))
    const migration = await readFile(new URL('../supabase/migrations/202612040001_launch_hardening.sql', import.meta.url), 'utf8')
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(await readFile(new URL('../supabase/migrations/202612040002_api_grants.sql', import.meta.url), 'utf8'))
    const onboarding = await readFile(new URL('../supabase/migrations/202612040003_organizer_access_requests.sql', import.meta.url), 'utf8')
    await db.exec(onboarding)
    await db.exec(onboarding)
    const messaging = await readFile(new URL('../supabase/migrations/202612050001_messaging_activity.sql', import.meta.url), 'utf8')
    await db.exec(messaging)
    await db.exec(messaging)
    await db.exec(await readFile(new URL('../supabase/migrations/202612050002_release_features.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612230001_rejoin_registration.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612230002_registration_alerts.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612270001_follows_and_event_updates.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612270002_wilaya_alerts.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612270003_payment_deadline.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612270004_native_push.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612270005_publish_alert_fixes.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612280001_outing_reviews.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612290001_admin_moderation.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612290002_participant_contact.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612300001_organizer_payments.sql', import.meta.url), 'utf8'))
    await db.exec(`
      GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage TO authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA storage TO anon;
    `)
    const ids = {
      manager: '00000000-0000-0000-0000-000000000001',
      alice: '00000000-0000-0000-0000-000000000002',
      bob: '00000000-0000-0000-0000-000000000003',
      admin: '00000000-0000-0000-0000-000000000004',
      event: '10000000-0000-0000-0000-000000000001',
      pending: '10000000-0000-0000-0000-000000000002',
      paid: '10000000-0000-0000-0000-000000000003',
    }
    const actor = async (id, role = 'authenticated') => {
      await db.exec('RESET ROLE')
      await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', $2, false)", [id ?? '', role])
      await db.exec(`SET ROLE ${role === 'anon' ? 'anon' : 'authenticated'}`)
    }
    const scalar = async (query, values = []) => Object.values((await db.query(query, values)).rows[0])[0]
    await db.exec("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    for (const [index, name] of ['manager', 'alice', 'bob', 'admin'].entries()) {
      await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [ids[name], `${name}@example.test`, { full_name: name, phone: `055100000${index + 1}` }])
    }
    await db.query("UPDATE public.profiles SET role = 'organizer' WHERE user_id = $1", [ids.manager])
    await db.query("UPDATE public.profiles SET role = 'admin' WHERE user_id = $1", [ids.admin])
    for (const [eventId, status, price] of [[ids.event, 'published', 0], [ids.pending, 'pending_approval', 0], [ids.paid, 'published', 100]]) {
      await db.query(`INSERT INTO public.events (id, organizer_id, title, slug, description, start_date, end_date,
        status, max_participants, pricing_type, price, payment_methods)
        VALUES ($1::uuid, $2, 'Test', $1::uuid::text, 'Test', now() + interval '1 hour', now() + interval '2 hours',
        $3, 1, $4, $5, ARRAY['baridimob']::payment_method[])`,
      [eventId, ids.manager, status, price ? 'paid' : 'free', price])
    }
    await actor(null, 'anon')
    await assert.rejects(db.query('SELECT email FROM profiles'), /permission denied/, 'private tables are unavailable anonymously')
    await assert.rejects(db.query("SELECT request_organizer_access('0555123456', 'Hiking events')"), /permission denied/)
    await assert.rejects(db.query('SELECT * FROM organizer_access_requests'), /permission denied/)
    assert.ok(await scalar('SELECT count(*)::int FROM event_categories') > 0, 'public reference data has API grants')
    await assert.rejects(db.query("DELETE FROM event_categories"), /permission denied/)
    assert.equal(await scalar('SELECT count(*)::int FROM public_profiles'), 4)
    assert.equal(await scalar("SELECT count(*)::int FROM events WHERE status = 'pending_approval'"), 0)
    const publicProfile = (await db.query('SELECT * FROM public_profiles LIMIT 1')).rows[0]
    assert.ok(!('email' in publicProfile) && !('emergency_contact_phone' in publicProfile))

    await actor(ids.alice)
    await assert.rejects(db.query("UPDATE profiles SET role = 'admin' WHERE user_id = $1", [ids.alice]), /Privileged profile/)
    const createOwnEvent = `INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status)
      VALUES ($1, 'New organizer', $2, 'Test', now(), now() + interval '1 hour', $3) RETURNING id`
    await assert.rejects(db.query(createOwnEvent, [ids.alice, 'before-onboarding', 'draft']), /row-level security/)
    await assert.rejects(db.query("UPDATE profiles SET role = 'organizer' WHERE user_id = $1", [ids.alice]), /Privileged profile/)
    await assert.rejects(db.query('INSERT INTO organizer_profiles (user_id) VALUES ($1)', [ids.alice]), /row-level security/)
    await assert.rejects(db.query("SELECT request_organizer_access('', 'Hiking events')"), /phone number/)
    await assert.rejects(db.query("SELECT request_organizer_access('0555123456', 'Hi')"), /10 to 2000/)
    const accessRequest = await scalar("SELECT to_jsonb(request_organizer_access('+213 555 12 34 56', 'Guided hiking events in Oran'))")
    assert.equal(accessRequest.phone, '+213555123456')
    assert.equal(await scalar('SELECT role FROM profiles WHERE user_id = $1', [ids.alice]), 'user')
    await assert.rejects(db.query(createOwnEvent, [ids.alice, 'while-pending', 'draft']), /row-level security/)
    await assert.rejects(db.query("SELECT request_organizer_access('0555123456', 'Repeated request')"), /already pending/)
    await assert.rejects(db.query('UPDATE organizer_access_requests SET status = $1 WHERE id = $2', ['approved', accessRequest.id]), /permission denied/)
    await assert.rejects(db.query('SELECT review_organizer_access($1, true, true)', [accessRequest.id]), /administrator/)
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM organizer_access_requests'), 0, 'phone and requests stay private')
    const rejectedRequest = await scalar("SELECT to_jsonb(request_organizer_access('0555123456', 'Community events in Oran'))")
    await actor(ids.admin)
    await assert.rejects(db.query('SELECT review_organizer_access($1, false, false)', [rejectedRequest.id]), /rejection reason/)
    await db.query("SELECT review_organizer_access($1, false, false, 'Please explain your experience')", [rejectedRequest.id])
    await assert.rejects(db.query('SELECT review_organizer_access($1, true, false)', [accessRequest.id]), /Contact the applicant/)
    await db.query("SELECT review_organizer_access($1, true, true, 'Spoke to applicant')", [accessRequest.id])
    await assert.rejects(db.query('SELECT review_organizer_access($1, true, true)', [accessRequest.id]), /not pending/)
    assert.equal(await scalar("SELECT count(*)::int FROM admin_actions WHERE action_type = 'approve_organizer_access'"), 1)
    await actor(ids.bob)
    assert.equal(await scalar('SELECT role FROM profiles WHERE user_id = $1', [ids.bob]), 'user')
    const resubmitted = await scalar("SELECT to_jsonb(request_organizer_access('0555123456', 'Expanded community event proposal'))")
    assert.equal(resubmitted.id, rejectedRequest.id)
    assert.equal(resubmitted.status, 'pending')
    assert.equal(resubmitted.reviewed_by, null)
    await actor(ids.alice)
    assert.equal(await scalar('SELECT role FROM profiles WHERE user_id = $1', [ids.alice]), 'organizer')
    assert.equal(await scalar('SELECT count(*)::int FROM organizer_profiles WHERE user_id = $1', [ids.alice]), 1)
    assert.equal(await scalar('SELECT is_verified FROM organizer_profiles WHERE user_id = $1', [ids.alice]), false)
    const ownDraft = await scalar(createOwnEvent, [ids.alice, 'new-organizer-draft', 'draft'])
    await db.query("UPDATE events SET title = 'Updated draft' WHERE id = $1", [ownDraft])
    await db.query("UPDATE events SET status = 'pending_approval' WHERE id = $1", [ownDraft])
    await scalar(createOwnEvent, [ids.alice, 'new-organizer-submit', 'pending_approval'])
    await assert.rejects(db.query(createOwnEvent, [ids.alice, 'new-organizer-publish', 'published']), /administrator approval/)
    assert.equal(await scalar('SELECT count(*)::int FROM profiles'), 1)
    const registration = (await db.query(`INSERT INTO event_participants (event_id, user_id, status, payment_status)
      VALUES ($1, $2, 'confirmed', 'confirmed') RETURNING *`, [ids.event, ids.alice])).rows[0]
    assert.equal(registration.status, 'approved', 'caller cannot choose registration status')
    assert.equal(registration.payment_status, null)
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id = $1', [ids.event]), 1)
    await assert.rejects(db.query("UPDATE event_participants SET status = 'confirmed' WHERE id = $1", [registration.id]), /Only the organizer/)
    await actor(ids.bob)
    await assert.rejects(db.query('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2)', [ids.event, ids.bob]), /Event is full/)
    await actor(ids.alice)
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [registration.id])
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id = $1', [ids.event]), 0)
    await actor(ids.manager)
    await assert.rejects(db.query("UPDATE events SET status = 'published' WHERE id = $1", [ids.pending]), /managed by the platform/)
    await assert.rejects(db.query('UPDATE events SET current_participants = 99 WHERE id = $1', [ids.event]), /managed by the platform/)

    await actor(ids.alice)
    const paidId = await scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [ids.paid, ids.alice])
    const path = `${ids.alice}/${ids.paid}/proof.pdf`
    await assert.rejects(db.query('SELECT submit_payment_proof($1, $2)', [paidId, path]), /file is missing/)
    await db.query("INSERT INTO storage.objects (bucket_id, name) VALUES ('payment-proofs', $1)", [path])
    await db.query('SELECT submit_payment_proof($1, $2)', [paidId, path])
    assert.equal(await scalar('SELECT payment_status FROM event_participants WHERE id = $1', [paidId]), 'proof_uploaded')
    await assert.rejects(db.query('SELECT review_payment($1, true)', [paidId]), /Only the organizer/)
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM storage.objects'), 0, 'other users cannot read payment proofs')
    await actor(ids.manager)
    assert.equal(await scalar('SELECT count(*)::int FROM storage.objects'), 1)
    assert.equal(await scalar('SELECT count(*)::int FROM profiles'), 1, 'organizers cannot query private attendee profiles directly')
    const participants = await scalar('SELECT get_event_participants($1)', [ids.paid])
    assert.equal(participants[0].profile.email, 'alice@example.test')
    assert.ok(!('date_of_birth' in participants[0].profile))
    await db.query('SELECT review_payment($1, false)', [paidId])
    await actor(ids.alice)
    assert.equal(await scalar('SELECT payment_status FROM event_participants WHERE id = $1', [paidId]), 'rejected')
    await db.query('SELECT submit_payment_proof($1, $2)', [paidId, path])
    await actor(ids.manager)
    await db.query('SELECT review_payment($1, true)', [paidId])
    assert.equal(await scalar('SELECT payment_status FROM event_participants WHERE id = $1', [paidId]), 'confirmed')
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id = $1', [ids.paid]), 1, 'payment confirmation does not double-count')
    await assert.rejects(db.query('SELECT review_payment($1, true)', [paidId]), /awaiting review/)

    await actor(ids.alice)
    await assert.rejects(db.query('SELECT get_event_participants($1)', [ids.paid]), /Only the organizer/)
    await assert.rejects(db.query("UPDATE event_participants SET status = 'cancelled', payment_status = NULL WHERE id = $1", [paidId]), /Only the organizer/)
    await assert.rejects(db.query("INSERT INTO notifications (user_id, type, title, body) VALUES ($1, 'admin_warning', 'Fake', 'Fake')", [ids.bob]), /row-level security/)

    await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    await db.query("UPDATE events SET requires_approval = true, waitlist_enabled = true WHERE id = $1", [ids.event])
    // A fresh event avoids reusing Alice's cancelled registration (unique event/user pair).
    const approvalEvent = await scalar(`INSERT INTO events (organizer_id, title, slug, description, start_date, end_date, status, max_participants, requires_approval, waitlist_enabled)
      VALUES ($1, 'Approval', 'approval-test', 'Test', now(), now() + interval '2 hours', 'published', 1, true, true) RETURNING id`, [ids.manager])
    await actor(ids.alice)
    const alicePending = await scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [approvalEvent, ids.alice])
    await actor(ids.bob)
    const bobPending = await scalar('INSERT INTO event_participants (event_id, user_id) VALUES ($1, $2) RETURNING id', [approvalEvent, ids.bob])
    await actor(ids.manager)
    await db.query("UPDATE event_participants SET status = 'approved' WHERE id = $1", [alicePending])
    await db.query("UPDATE event_participants SET status = 'approved' WHERE id = $1", [alicePending])
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id = $1', [approvalEvent]), 1)
    await assert.rejects(db.query("UPDATE event_participants SET status = 'approved' WHERE id = $1", [bobPending]), /Event is full/)
    const chatId = await scalar("SELECT id FROM chats WHERE event_id = $1 AND type = 'event'", [approvalEvent])
    await actor(ids.bob)
    await assert.rejects(db.query('INSERT INTO chat_members (chat_id, user_id) VALUES ($1, $2)', [chatId, ids.bob]), /row-level security/)
    await actor(ids.alice)
    assert.ok(await scalar('SELECT count(*)::int FROM chat_members'), 'chat member policy does not recurse')
    const otherChat = await scalar("SELECT id FROM chats WHERE event_id = $1 AND type = 'event'", [ids.paid])
    await assert.rejects(db.query('UPDATE chat_members SET chat_id = $1 WHERE chat_id = $2 AND user_id = $3', [otherChat, chatId, ids.alice]), /permission denied/, 'members cannot move themselves to another room')
    await db.query('UPDATE chat_members SET last_read_at = now() WHERE chat_id = $1 AND user_id = $2', [chatId, ids.alice])
    const messageId = await scalar("INSERT INTO messages (chat_id, sender_id, content) VALUES ($1, $2, 'Meet at 9') RETURNING id", [chatId, ids.alice])
    await actor(ids.manager)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'new_message' AND data->>'message_id' = $1", [messageId]), 1, 'other members receive a message notification')
    await db.query('UPDATE chat_members SET is_muted = true WHERE chat_id = $1 AND user_id = $2', [chatId, ids.manager])
    await actor(ids.alice)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'new_message' AND data->>'message_id' = $1", [messageId]), 0, 'sender is not notified')
    const mutedMessage = await scalar("INSERT INTO messages (chat_id, sender_id, content) VALUES ($1, $2, 'Muted test') RETURNING id", [chatId, ids.alice])
    await actor(ids.manager)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type = 'new_message' AND data->>'message_id' = $1", [mutedMessage]), 0, 'muted members are not notified')
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM messages WHERE chat_id = $1', [chatId]), 0, 'outsiders cannot read chat messages')
    await assert.rejects(db.query("INSERT INTO messages (chat_id, sender_id, content) VALUES ($1, $2, 'Not a member')", [chatId, ids.bob]), /row-level security/)
    await assert.rejects(db.query("DELETE FROM notifications WHERE data->>'message_id' = $1 RETURNING id", [messageId]).then(result => { if (!result.rows.length) throw new Error('No access') }), /No access/)
    await actor(ids.alice)
    await db.query("INSERT INTO storage.objects (bucket_id, name) VALUES ('message-images', $1)", [`messages/${chatId}/image.png`])
    await actor(ids.bob)
    assert.equal(await scalar("SELECT count(*)::int FROM storage.objects WHERE bucket_id = 'message-images'"), 0)
    await actor(ids.alice)
    await db.query("UPDATE event_participants SET status = 'cancelled' WHERE id = $1", [alicePending])
    assert.equal(await scalar("SELECT count(*)::int FROM storage.objects WHERE bucket_id = 'message-images'"), 0, 'cancelled registration loses chat attachment access')
    // Release features: paid cancellation preserves the payment and opens a private manual request.
    await db.query('SELECT cancel_registration($1,true)', [paidId])
    assert.equal(await scalar('SELECT payment_status FROM event_participants WHERE id=$1',[paidId]), 'confirmed', 'cancellation must not claim that funds were refunded')
    assert.equal(await scalar('SELECT count(*)::int FROM refund_requests WHERE participant_id=$1',[paidId]), 1)
    await db.query('SELECT cancel_registration($1,true)', [paidId])
    assert.equal(await scalar('SELECT count(*)::int FROM refund_requests WHERE participant_id=$1',[paidId]), 1, 'cancellation is idempotent')
    const refundId = await scalar('SELECT id FROM refund_requests WHERE participant_id=$1',[paidId])
    await actor(ids.bob)
    assert.equal(await scalar('SELECT count(*)::int FROM refund_requests'), 0)
    await assert.rejects(db.query('SELECT cancel_registration($1,true)',[paidId]),/not found/)
    await assert.rejects(db.query("SELECT resolve_refund_request($1,'No refund')",[refundId]),/Organizer access/)
    const bobRegistration = (await db.query('INSERT INTO event_participants(event_id,user_id) VALUES($1,$2) RETURNING *',[ids.event,ids.bob])).rows[0]
    await assert.rejects(db.query('UPDATE event_participants SET ticket_token=gen_random_uuid() WHERE id=$1',[bobRegistration.id]),/Ticket identity|Only the organizer/)
    await assert.rejects(db.query('SELECT check_in_ticket($1,$2)',[ids.event,bobRegistration.ticket_token]),/Organizer access/)
    await actor(ids.manager)
    await assert.rejects(db.query('SELECT check_in_ticket($1,$2)',[ids.event,bobRegistration.ticket_token]),/not eligible/)
    await db.query("UPDATE event_participants SET status='approved' WHERE id=$1",[bobRegistration.id])
    const checked = await scalar('SELECT check_in_ticket($1,$2)',[ids.event,bobRegistration.ticket_token])
    assert.equal(checked.already_checked_in,false)
    assert.equal((await scalar('SELECT check_in_ticket($1,$2)',[ids.event,bobRegistration.ticket_token])).already_checked_in,true)
    assert.equal(await scalar('SELECT current_participants FROM events WHERE id=$1',[ids.event]),1,'repeated scans do not increment attendance')
    await assert.rejects(db.query('SELECT check_in_ticket($1,$2)',[approvalEvent,bobRegistration.ticket_token]),/not valid/)
    await db.query("SELECT resolve_refund_request($1,'Contacted participant; decision agreed outside the app')",[refundId])
    await actor(ids.alice)
    assert.equal(await scalar('SELECT status FROM refund_requests WHERE id=$1',[refundId]),'resolved')
    await actor(ids.manager)
    const notifiedBefore = await scalar("SELECT count(*)::int FROM notifications WHERE type='new_message'")
    await db.query('SELECT save_notification_preferences(false,true,true,false)')
    await db.query('UPDATE chat_members SET is_muted=false WHERE chat_id=$1 AND user_id=$2',[otherChat,ids.manager])
    await actor(ids.alice)
    // Use the still-accessible event group created above; test preferences on a direct administrative insert.
    await actor(ids.admin)
    await db.query("INSERT INTO notifications(user_id,type,title,body) VALUES($1,'new_message','Hidden','Hidden')",[ids.manager])
    await actor(ids.manager)
    assert.equal(await scalar("SELECT count(*)::int FROM notifications WHERE type='new_message'"),notifiedBefore,'message preference filters optional notifications')
    await assert.rejects(db.query('SELECT claim_push_jobs()'),/permission denied/)
    await assert.rejects(db.query("SELECT register_push_subscription('https://127.0.0.1/internal',$1,$2)",['A'.repeat(87),'B'.repeat(22)]),/Unsupported push/)
    await db.query("SELECT record_runtime_error('render_error','/messages')")
    assert.equal(await scalar('SELECT count(*)::int FROM runtime_errors'),0,'non-admin users cannot inspect technical reports')
    await actor(ids.admin)
    assert.equal(await scalar('SELECT count(*)::int FROM runtime_errors'),1)
    assert.ok(await scalar("SELECT count(*)::int FROM notifications WHERE type='admin_review_required'")>0,'new moderation requests notify admins')
    await db.exec("RESET ROLE; SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    await db.query('UPDATE profiles SET is_banned = true WHERE user_id = $1', [ids.bob])
    await actor(ids.bob)
    await assert.rejects(db.query("SELECT request_organizer_access('0555123456', 'Banned request')"), /active account/)
  } finally {
    await db.close()
  }
})
