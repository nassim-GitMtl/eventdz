# Notifications and release features

## Database

Apply `supabase/migrations/202612050002_release_features.sql` once after the earlier
migrations. It adds private preferences, refund requests, ticket tokens, push jobs,
subscriptions, reminder deduplication, and technical-error aggregation. All new
critical preference, booking, check-in and reporting mutations use restricted RPCs.
Subscriptions can only be deleted by their owner. The migration is covered by the
local PostgreSQL regression test; production concurrency still needs a staging test.

`supabase/jobs/reminders.sql` schedules in-app reminders every five minutes on
hosted Supabase. It issues one reminder per registration in the 24 hours before
the event. It does not send email or require a laptop to remain running.

## Participant and organizer flows

- Cancellation is available from the event's registration panel. Active seats are
  released, organizers are notified, and waitlisted attendees receive an availability
  notice, not an automatic reservation or automatic promotion.
- Confirmed payments remain confirmed after cancellation. Participants can request
  manual refund review; organizers record their response in the dashboard. Closing
  a request does not initiate or certify a financial transfer.
- Approved, eligible registrations display private QR tickets. Organizers open
  `/dashboard/check-in`, select a trip, scan or paste the token and validate it.
  Database checks enforce event ownership, payment confirmation, the check-in window
  and idempotence. Camera permission is requested only after the scanner is opened.
- `/notifications/settings` controls messages, reminders and announcements.
  Transactional booking decisions and administrative alerts cannot be hidden by
  these optional preferences. Push is explicit opt-in per device.

## Optional Web Push activation

Production was configured with explicit owner approval on December 5, 2026.
The four required variables are stored as Vercel production Secrets, not project
files. The separate worker token is also in Supabase Vault. Public configuration
and authenticated worker checks passed; no device subscriptions were created.
Real-device delivery, permission prompts and two-account interaction tests remain
outstanding. Server-error recording is enabled but was not tested by deliberately
crashing production.

On a new deployment, delivery stays disabled until these **server-only** variables
variables are configured:

- `SUPABASE_SERVICE_ROLE_KEY`: privileged backend credential. Never expose it with
  a NEXT_PUBLIC prefix, paste it in chat, or commit it.
- `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: generated together with web-push's
  `generateVAPIDKeys()`. Keep the private key stable and secret.
- `CRON_SECRET`: a random secret of at least 32 bytes protecting the worker.
- `VAPID_SUBJECT` (optional): a real contact URI owned by the project; defaults to
  the current site's contact page, not an invented email address.

The public VAPID key is exposed through `/api/push/config`; all other secrets stay
on the server. Put the same CRON_SECRET in Supabase Vault as
`eventdz_worker_secret`, then run `supabase/jobs/push-delivery.sql`. Do not enable
the scheduler before deployment and secret configuration are complete. The worker
claims five jobs per run, leases them for two minutes, retries up to five times,
and removes expired subscriptions. Delivery is best effort; notification tags
deduplicate retries on devices. Reads, mute preferences, disabled categories and
banned accounts are checked again at delivery. Lock-screen payloads are generic
and never include private message text. No offline cache is installed by sw.js.

On shared devices, sign-out deletes and unsubscribes the current browser endpoint.
Disabling one device does not disable other devices. Enabling push on iOS may
require installing the site on the home screen. Validate on real target devices.

## Error monitoring

Signed-in client failures are reported through the same-origin `/api/monitoring`
endpoint. It accepts only bounded category/route data, not messages or stacks.
Reports are aggregated by reporter, category, normalized route and hour; raw query
strings, ticket IDs, form data and credentials are not stored. Admins see reports
under Admin > Suivi technique and receive a first-occurrence alert. Records are
retained for 30 days and pruned by the reminder job and as reports arrive.

Server instrumentation emits sanitized categories into Vercel logs. Once the
server credential above is configured, server failures also appear in the admin
error inbox. Anonymous client errors are not accepted by the database endpoint.
This is basic first-party monitoring, not full tracing, an uptime SLA or an
on-call paging system. Camera, two-user chat and push-permission tests remain
blocked until interactive browser access is restored.

## Scheduler operations

Cron jobs are external state and must be disabled when cloning a production
database into staging. Pause `eventdz-reminders` and `eventdz-push-delivery` in the
Supabase Cron dashboard before a restore, and use separate secrets/endpoints in
staging. Review queue failures and scheduled-job results after deployment.

Hosted pg_net tables have platform-managed PUBLIC grants that project-level
REVOKE statements cannot remove. They are not exposed through the Data API and
the app's anon/authenticated roles cannot log in to Postgres directly. Production
verification confirmed a net-schema API request is rejected with PGRST106. Do not
expose net, add arbitrary-SQL RPCs, or give untrusted users database login roles.
Database administrators can inspect outgoing headers: only the dedicated worker
token, never the Supabase server key or VAPID private key, is used there. See
[Supabase's permission guidance](https://supabase.com/kb/troubleshooting/revoking-access-to-pg_net-objects-has-no-effect-0bbc16).

`scripts/rotate-push-worker.mjs --owner-approved` pauses the job, clears its pending
requests, replaces the worker token through stdin in Vercel and Vault, deploys,
checks authentication, and resumes delivery. Inspect scheduler state after any
failure; rotation is not an atomic operation across the two services.

## Hosting on AWS Amplify

The site runs on AWS Amplify (app `eventdz`, region eu-north-1); Supabase stays the database.
`node scripts/configure-amplify.mjs --env <preview|production> --owner-approved` reads the
Supabase service key with the Supabase CLI, stores it with new VAPID keys and a new
`CRON_SECRET` as Amplify secrets, redeploys that environment, checks the worker, then replaces
the Vault secret and points the `eventdz-push-delivery` job at the environment's URL. Browser
subscriptions made on another origin do not carry over: members turn notifications on again.
