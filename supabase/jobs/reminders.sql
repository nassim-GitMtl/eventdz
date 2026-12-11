-- Run after 202612050002_release_features.sql on hosted Supabase, not in local PGlite.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('eventdz-reminders', '*/5 * * * *', $job$
  SELECT set_config('request.jwt.claim.role', 'service_role', true);
  SELECT public.queue_event_reminders();
  DELETE FROM public.runtime_errors WHERE last_seen < now()-interval '30 days';
$job$);
