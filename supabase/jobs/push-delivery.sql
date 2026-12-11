-- Prerequisites: deployed /api/jobs/notifications worker, Vercel server secrets,
-- and a Vault secret named eventdz_worker_secret containing the same CRON_SECRET.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
-- Hosted pg_net grants are managed by supabase_admin. Keep net out of the Data API
-- and never grant untrusted users direct database logins or arbitrary-SQL RPCs.
SELECT cron.schedule('eventdz-push-delivery', '* * * * *', $job$
  SELECT net.http_post(
    url := 'https://eventdz-khaki.vercel.app/api/jobs/notifications',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' ||
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'eventdz_worker_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);

-- Updating an existing named schedule does not reactivate a paused job.
SELECT cron.alter_job(jobid, active := true)
FROM cron.job WHERE jobname = 'eventdz-push-delivery';
