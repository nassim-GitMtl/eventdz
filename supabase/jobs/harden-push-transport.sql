-- Pause transport before rotating its credential. Never select or log queue headers.
SELECT cron.alter_job(jobid, active := false)
FROM cron.job WHERE jobname = 'eventdz-push-delivery';
-- Hosted pg_net grants cannot be revoked by postgres. Verify net is not exposed
-- through the Data API separately; do not claim a successful table-level revoke.
DO $roles$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon', 'authenticated') AND rolcanlogin) THEN
    RAISE EXCEPTION 'Public app roles must not have direct database logins';
  END IF;
END $roles$;
DELETE FROM net.http_request_queue WHERE url = 'https://eventdz-khaki.vercel.app/api/jobs/notifications';
