// Shared bootstrap for database tests: a Supabase-shaped PGlite with every migration applied.
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export const ids = {
  manager: '00000000-0000-0000-0000-000000000001',
  alice: '00000000-0000-0000-0000-000000000002',
  bob: '00000000-0000-0000-0000-000000000003',
  free: '20000000-0000-0000-0000-000000000001',
  paid: '20000000-0000-0000-0000-000000000002',
}

export async function freshDatabase() {
  const db = new PGlite()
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
  // Later migrations, each applied twice to prove they can be re-run safely.
  for (const name of ['202612230001_rejoin_registration', '202612230002_registration_alerts', '202612270001_follows_and_event_updates', '202612270002_wilaya_alerts', '202612270003_payment_deadline', '202612270004_native_push', '202612270005_publish_alert_fixes', '202612280001_outing_reviews', '202612290001_admin_moderation', '202612290002_participant_contact', '202612300001_organizer_payments', '202612300002_roll_call', '202612300003_participant_message', '202612300004_trip_day', '202612300005_trip_buses', '202612300006_billing', '202612300007_bus_leads', '202612300008_passenger_buses', '202612300009_account_safety', '202612310001_hold_publication_limit']) {
    const sql = await readFile(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), 'utf8')
    await db.exec(sql)
    await db.exec(sql)
  }
  await db.exec(`
    GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage TO authenticated;
    GRANT SELECT ON ALL TABLES IN SCHEMA storage TO anon;
  `)
  const actor = async (id) => {
    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.role', 'authenticated', false)", [id])
    await db.exec('SET ROLE authenticated')
  }
  const scalar = async (query, values = []) => Object.values((await db.query(query, values)).rows[0])[0]
  await db.exec("SELECT set_config('request.jwt.claim.role', 'service_role', false)")
  for (const [index, name] of ['manager', 'alice', 'bob'].entries()) await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [ids[name], `${name}@example.test`, { full_name: name[0].toUpperCase() + name.slice(1), phone: `055100000${index + 1}` }])
  await db.query("UPDATE public.profiles SET role = 'organizer' WHERE user_id = $1", [ids.manager])
  for (const [eventId, price, waitlist] of [[ids.free, 0, true], [ids.paid, 100, false]]) {
    await db.query(`INSERT INTO public.events (id, organizer_id, title, slug, description, start_date, end_date,
      status, max_participants, pricing_type, price, payment_methods, waitlist_enabled)
      VALUES ($1::uuid, $2, 'Sortie test', $1::uuid::text, 'Test', now() + interval '1 day', now() + interval '2 days',
      'published', 1, $3, $4, ARRAY['baridimob']::payment_method[], $5)`, [eventId, ids.manager, price ? 'paid' : 'free', price, waitlist])
  }
  return { db, actor, scalar }
}
