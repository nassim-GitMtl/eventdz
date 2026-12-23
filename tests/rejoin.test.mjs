import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('a member who cancelled can register again, within capacity and without payment shortcuts', async () => {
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
    const rejoin = await readFile(new URL('../supabase/migrations/202612230001_rejoin_registration.sql', import.meta.url), 'utf8')
    await db.exec(rejoin)
    await db.exec(rejoin)
    await db.exec(`
      GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage TO authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA storage TO anon;
    `)
    const ids = {
      manager: '00000000-0000-0000-0000-000000000001',
      alice: '00000000-0000-0000-0000-000000000002',
      bob: '00000000-0000-0000-0000-000000000003',
      free: '20000000-0000-0000-0000-000000000001',
      paid: '20000000-0000-0000-0000-000000000002',
    }
    const actor = async (id) => {
      await db.exec('RESET ROLE')
      await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)", [id])
      await db.exec('SET ROLE authenticated')
    }
    const scalar = async (query, values = []) => Object.values((await db.query(query, values)).rows[0])[0]
    await db.exec("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
    for (const name of ['manager', 'alice', 'bob']) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [ids[name], `${name}@example.test`])
    await db.query("UPDATE public.profiles SET role = 'organizer' WHERE user_id = $1", [ids.manager])
    for (const [eventId, price, waitlist] of [[ids.free, 0, true], [ids.paid, 100, false]]) {
      await db.query(`INSERT INTO public.events (id, organizer_id, title, slug, description, start_date, end_date,
        status, max_participants, pricing_type, price, payment_methods, waitlist_enabled)
        VALUES ($1::uuid, $2, 'Test', $1::uuid::text, 'Test', now() + interval '1 day', now() + interval '2 days',
        'published', 1, $3, $4, ARRAY['baridimob']::payment_method[], $5)`, [eventId, ids.manager, price ? 'paid' : 'free', price, waitlist])
    }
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
