# EventDZ launch checks

## Event photos and social links

`202612050003_event_media.sql` adds up to three optional HTTPS social links per
event. The form requires one main photo before continuing and allows two extras;
incomplete drafts remain saveable. Saved photos can be removed/replaced in the
edit form. Events are saved as drafts while media is synchronized, then submitted
to moderation. Database triggers enforce the three-photo limit and one cover on
submission/approval, without deleting legacy events or bypassing organizer access.
Existing events without a cover must add one before their next submission or
approval. Social links are validated again by the database and rendered safely
in a new tab. Twenty-two tests, TypeScript and changed-file lint checks pass.
Authenticated browser upload/edit testing remains outstanding.

## Release features

See `docs/NOTIFICATIONS.md` for admin alerts, cancellation and manual refund review,
optional notification categories, Web Push setup, QR check-in and first-party error
monitoring. `202612050002_release_features.sql` was applied to production and the
`eventdz-reminders` Supabase Cron job was enabled. With explicit owner approval,
the server credential and VAPID/worker keys were configured as production Vercel
Secrets. Push configuration and centralized server-error recording are enabled.
Push requires explicit opt-in on each device; real-device delivery remains untested.

Compatible updates moved Next.js to 15.5.29 and override PostCSS with 8.5.34 or
later within major version 8. npm audit reports zero known vulnerabilities.
Nineteen automated tests and TypeScript pass; error-level ESLint checks also pass. No camera,
real-device push, two-account chat or mobile screenshot testing was possible
because the interactive browser gate remains blocked.

Production deployment `dpl_AJAWFLdXY6YjLaprKvY172avcaAQ` is ready. The previous release's HTTP checks
covered 15 routes, 24 assets and five API access-control cases without failures.
The configured push endpoint returns only the public VAPID key; anonymous worker and
monitoring requests are rejected, and oversized monitoring bodies return 413.

After worker-token rotation, both Supabase schedules were verified active. The
once-per-minute push job succeeded and its HTTP response was 200. Anonymous worker
access still returns 401; the public push config returns exactly one public-key
field. Hosted transport grants are platform-managed, not locally revocable; the
net schema was verified unavailable through the Data API. See NOTIFICATIONS.md
for operational boundaries and outstanding real-device tests.

## December 5 interface and messaging redesign

The shared interface now uses ivory/white surfaces, terracotta actions, restrained
borders, compact controls, and the existing Fraunces/Manrope/Arabic font families.
Navigation, cards, event detail, profile, and creation steps use this direction;
no invented listings or popularity claims were added. Design craft guidance was
informed by unslop by Damir Sokolovsky (@heydamir), CC BY 4.0.

Messaging now supports conversation search, per-room drafts, cursor-paginated
history, multiline/IME-safe input, immediate send acknowledgements, private image
links, connection feedback, periodic reconciliation and personal notification mute.
The notification inbox has unread filtering, pagination, deep links and a shared
header count. Muted chat members do not receive new-message notifications.

Apply `supabase/migrations/202612050001_messaging_activity.sql` before releasing
these changes. It adds message notification delivery and pagination indexes, and
limits chat-member updates to `last_read_at` and `is_muted`. The migration is
idempotent and regression-tested with PGlite. Reapplying the older blanket grants
migration afterward would restore table-wide membership UPDATE privileges.

The profile Reviews tab reads real received reviews; Created includes drafts and
pending moderation with status labels. The initial profile lists are bounded
(12 joined, 24 created/saved/reviews); they are not presented as complete totals.
Existing legacy dashboard analytics and multi-step admin operations still need a
separate deeper product pass. No browser screenshot audit or authenticated two-user
end-to-end test was possible because interactive browser access remains blocked.
Before launch, verify two-account chat delivery, reconnect, mute, scrolling, image
upload and signed-link expiry, notification synchronization, and small-screen/RTL
layouts. In-app notifications are not native push notifications.

The messaging migration was applied to production and verified read-only:
table-wide membership UPDATE is denied, `chat_id` cannot be updated, personal
read/mute fields remain writable, and the message notification trigger exists.
Deployment `dpl_RBmG2Src1ba4z8KR51F8US1Znc72` is ready at the production alias.
Fifteen tests, TypeScript and error-level ESLint checks passed. Read-only HTTP
checks covered 19 routes and 33 static assets with no failures. These do not
replace the outstanding visual and authenticated two-user tests described above.

## December 5 reliability pass

- Password recovery now exchanges its code at `/auth/recovery` and opens a real
  `/auth/update-password` form. Production and localhost recovery callbacks were
  added to the Supabase allowlist without changing other hosted settings.
- Explore URLs retain supported filters and can be copied using Share Search.
  Paid-event filtering is enforced; date-only boundaries include the entire day
  in Algeria's UTC+01 timezone. Loaded result counts are not presented as totals.
- Event details can download an RFC 5545 calendar file without an external service.
  Calendar text is escaped and long UTF-8 lines are folded safely.
- Notification subscriptions are cleaned up, incoming rows are deduplicated, and
  failures expose retry or error feedback. Read/delete actions are keyboard buttons;
  related event/message links stay within the application.
- Favorite and clipboard actions await completion. Admin event, role, ban, report,
  and settings updates now reject backend errors and missing target rows before
  reporting success. Multi-step legacy admin operations are not atomic transactions.

Eleven automated tests, TypeScript and error-level ESLint checks pass. Database
tests use local PGlite, not the production database. Interactive browser testing
was unavailable because of the browser access/usage gate. No recovery emails,
new registrations, event publications or payment submissions were triggered as tests.
Manually verify password recovery with an owner-controlled mailbox, notifications
with two sessions, calendar import and mobile/keyboard layouts before launch.

Production deployment `dpl_3XXRMJJmH3fQbpcyx6TaHKXfyP5r` is ready at
`https://eventdz-khaki.vercel.app`. Read-only HTTP checks covered 20 routes and
19 JavaScript assets from Home/Login. Public pages returned 200; protected routes
redirected to login; a missing recovery code redirected to the reset form.
The existing `randonee` event was confirmed read-only as `pending_approval`, not
published, so its anonymous detail 404 and omission from public listings are
expected moderation behavior. No event status was changed during this audit.

## Database deployment comes first

The launch-hardening application changes depend on
`supabase/migrations/202612040001_launch_hardening.sql` and
`supabase/migrations/202612040002_api_grants.sql`.
Event creation additionally requires
`supabase/migrations/202612040003_organizer_access_requests.sql`. Regular users
cannot open the event form, self-assign an organizer role or create an organizer
profile. They request access at `/organizer-access` with a required phone number
and project description. An administrator reviews requests under Admin > Organisateurs
and must confirm contacting the applicant before approval. Approval grants only
standard organizer access, never verification or administrator privileges.
Requests and contact details are visible only to their applicant and administrators.
Apply these migrations to the existing EventDZ Supabase database before deploying
the corresponding application build. Do not rerun the old `policies.sql` afterward:
it contains the original, more permissive policies that the migration replaces.

The migration runs in a transaction. It creates safe public profile views, protects
privileged fields, enforces event moderation, serializes registration and approval
against event capacity, reconciles attendance counts, adds atomic payment-proof
submission/review, and makes the payment-proofs bucket private.

For a fresh database, apply `schema.sql`, `policies.sql`, `seed.sql`, `functions.sql`,
then all migrations in timestamp order. For an existing database, apply the migrations after
checking that its schema matches the repository. Back up the live database first.

With Supabase CLI access and an existing linked project:

```sh
npx supabase db push --dry-run
npx supabase db push
```

The migrations can also be run in the Supabase Dashboard SQL editor.

On December 4, 2026, the replacement backend
`https://brjqjqlhmhqbgzemfewx.supabase.co` was initialized with the baseline,
reference seed and both migrations. Public REST checks returned 18 categories and
58 wilayas; anonymous private-profile access was denied. Payment-proof and
message-image buckets were verified private. Local and Vercel production environment
variables now target this project with its public publishable key.
No old accounts, events or uploads were migrated.

## Checks before deploying

Use Node.js 22.18 or later for the TypeScript redirect test.

```sh
npm ci
npm test
npm run lint
npm run build
```

The PostgreSQL regression test uses PGlite with local stubs for Supabase's auth and
storage schemas. It tests permissions, atomic rollback and capacity enforcement;
it does not simulate independent concurrent database connections or Supabase's
HTTP/storage services. Test those against a staging Supabase project as well.

## Vercel and authentication

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
`NEXT_PUBLIC_APP_URL` in Vercel production. Do not expose a service-role key in
browser variables. The current Vercel production URL is
`https://eventdz-khaki.vercel.app`.

The production Site URL and production/localhost callback allowlist were configured
using the checked-in minimal `supabase/config.jsonc`, leaving other hosted settings
unchanged. Email authentication is enabled without confirmation, as requested by
the project owner. Email ownership is therefore not verified during signup. Google OAuth
is disabled in the new project; configure its provider credentials in Supabase
then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and redeploy to display its login
button (hidden by default). Verify email confirmation and OAuth
using accounts you control.

Deploy only after the database migration is applied:

```sh
npx vercel deploy --prod
```

## Staging smoke test

- Anonymous visitors can browse only public, published events and safe profile fields.
- Anonymous access to admin, dashboard, create-event, and payment routes redirects to login.
- A regular account cannot grant itself admin or verified-organizer privileges.
- An organizer's new event stays private until an administrator publishes it.
- Simultaneous registrations for the final seat allow only one approved participant.
- Approving requests respects capacity; repeated approval does not increment attendance twice.
- Cancellation releases the seat; waitlisted users are not asked to pay.
- JPG/PNG/WebP/PDF payment proofs are private; unrelated accounts cannot download them.
- Failed proof submission does not show success; rejected proofs can be resubmitted.
- Organizers can view a short-lived proof link and approve or reject it.
- Search errors show a retry action; changing filters cannot restore stale results.
- Mobile zoom, keyboard form labels and modal focus/Escape behavior work.

## Remaining release work

Public copy must describe implemented behavior, not assumed popularity or guarantees.
The hero uses product facts instead of invented event/participant totals or ratings.
Organizer approval and event moderation remain separate. Payment instructions and
proof review are not a payment-processing or automatic-refund service. Contact does
not simulate sending: set `NEXT_PUBLIC_SUPPORT_EMAIL` to a monitored address owned
by the project and redeploy before exposing email contact. Until then, the page
explicitly states that direct team contact is not configured. No response-time or
offline-functionality guarantee is advertised. Have the owner review legal/privacy
wording before launch; operational consistency is not a legal-compliance assessment.

Live authenticated smoke tests, end-to-end Storage upload/download verification,
Google provider setup, and real concurrent registration tests remain outstanding.
The first administrator was provisioned with the owner's explicit approval and a
`bootstrap_admin` audit entry. Never let a signup request assign itself that role.
Review and migrate legacy payment proofs before removing any old storage objects.
Native push notifications, offline support and QR scanning remain outside this web release.
