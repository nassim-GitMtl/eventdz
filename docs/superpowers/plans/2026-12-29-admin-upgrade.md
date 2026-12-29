# Admin Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/admin` safe and readable: a "À traiter" queue, a searchable Sorties list with a full review panel, and moderation actions that always tell the right people.

**Architecture:** One SECURITY DEFINER database function, `admin_review_event`, does publish / reject / cancel, the log and the organizer notice in one transaction. The participants trigger reads a transaction-local note to word admin cancellations. The 1,140-line admin page is split into focused components under `src/components/admin/`, with pure labels and filter rules in `src/lib/admin-labels.ts`.

**Tech Stack:** Next.js 15.5 App Router (client components), Supabase JS, Postgres (PGlite in tests), Tailwind 4, lucide-react, node:test.

**Spec:** `docs/superpowers/specs/2026-12-29-admin-upgrade-design.md`

## Global Constraints

- All UI copy is French. No emoji. Statuses and roles shown with French labels, never raw codes.
- Styling uses the site tokens (`--ink-*`, `--brand`, `--brand-dark`, `--line`, `--bg-muted`, `surface-card`). No new colored stat tiles.
- Reasons for refuse and cancel are required, trimmed, at most 1000 characters (`MODERATION_REASON_MAX = 1000`).
- Admin cancellation copy for participants and organizer: `Annulée par l’équipe EventDZ. Motif : <reason>`. Organizer cancellation keeps `L’organisateur a annulé cette sortie.`
- New migration `supabase/migrations/202612290001_admin_moderation.sql` must be re-runnable (applied twice in tests) and is applied to live only with the owner's yes.
- Tests: `node --experimental-strip-types --test tests/*.test.mjs`. Lint baseline is 8 warnings, 0 errors. Tested lib modules import no local modules.

## Review Focus

1. Cancelling an outing that already ended, or that is still under review: refused by the database, the UI never offers it.
2. A non-admin calling `admin_review_event` directly: refused, nothing changes, nothing logged.
3. A reason that is only spaces: refused for reject and cancel.
4. Search text containing `%`, `_` or `,`: matched literally, no PostgREST error.
5. An organizer cancelling their own outing after an admin cancellation in the same session: keeps the organizer wording (the note is transaction-local).

---

### Task 1: Moderation function and admin cancellation wording

**Files:**
- Create: `supabase/migrations/202612290001_admin_moderation.sql`
- Modify: `tests/db-setup.mjs` (append `'202612290001_admin_moderation'` to the later-migrations list), `tests/database.test.mjs` (same registration as other migrations)
- Test: `tests/admin-moderation.test.mjs`

**Interfaces:**
- Produces: `public.admin_review_event(target_event uuid, decision text, reason text DEFAULT '') RETURNS text` (the new status), EXECUTE granted to `authenticated`. Decisions: `'publish' | 'reject' | 'cancel'`.
- Produces: notification type `event_rejected` (title `Sortie non publiée`, body `« <title> » n’a pas été publiée. Motif : <reason>`, data `{event_id}`).

- [ ] **Step 1: Write the failing DB tests** in `tests/admin-moderation.test.mjs` using `freshDatabase()`; make Bob admin as service_role (`UPDATE public.profiles SET role='admin' WHERE user_id = ids.bob`); put `ids.free` back to `pending_approval` as service_role where a test needs it; register Alice on `ids.paid` (status `approved`, as service_role).
  - `non-admins cannot moderate`: as Alice, `admin_review_event(ids.free,'cancel','x')` rejects with /administrator/i; status unchanged; `admin_actions` count 0.
  - `publish only from review, organizer told`: pending → `'published'` returned; manager has one `event_approved` notification with title `Sortie publiée`; one `admin_actions` row `approve_event`. Publishing a published outing rejects with /under review/i.
  - `reject needs a reason and tells the organizer`: `reason='   '` rejects /reason/i; with `'Photos manquantes'` → status `archived`, `rejection_reason = 'Photos manquantes'`, manager gets `event_rejected` whose body contains `Motif : Photos manquantes`; log `reject_event` with reason.
  - `admin cancel tells participants and organizer who cancelled`: cancel `ids.paid` with `'Alerte météo'` → status `cancelled`; Alice's `event_cancelled` body = `Annulée par l’équipe EventDZ. Motif : Alerte météo`; manager gets `event_cancelled` with the same body; log `cancel_event`.
  - `cancel refused when ended, under review, or reasonless`: set `ids.paid` end_date to now() − 1 hour → /ended/i; pending outing → /published/i; blank reason → /reason/i.
  - `organizer wording is unchanged`: as manager, update `ids.paid` status to `cancelled` directly → Alice's body = `L’organisateur a annulé cette sortie.`
  - `reason length is capped`: 1001-character reason rejects /too long/i.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/admin-moderation.test.mjs` — expected FAIL (function does not exist).
- [ ] **Step 3: Write the migration** (BEGIN…COMMIT):
  - `admin_review_event` (plpgsql, SECURITY DEFINER, `SET search_path = ''`): raise `Administrator access required` unless `public.is_admin()`; lock the row (`FOR UPDATE`), raise `Event not found`; reason = `btrim(coalesce(reason,''))`, raise `Moderation reason is too long` over 1000; then per decision as in the spec's Rules (errors: `This event is not under review`, `A reason is required`, `Only published events can be cancelled`, `This event has already ended`, `Unknown decision`). For cancel, `PERFORM set_config('eventdz.admin_cancel_reason', reason, true)` before the UPDATE. Insert the organizer notification and the `admin_actions` row (`target_type 'event'`, `metadata {title, from_status}`). Return the new status. `REVOKE ALL … FROM PUBLIC; GRANT EXECUTE … TO authenticated`.
  - `CREATE OR REPLACE public.notify_participants_on_change()` with the 202612270001 body, changing only the cancellation branch: `admin_note := nullif(current_setting('eventdz.admin_cancel_reason', true), '')`; when set, `changes := ARRAY['Annulée par l’équipe EventDZ. Motif : ' || admin_note]`.
  - End with `NOTIFY pgrst, 'reload schema';`
- [ ] **Step 4: Register** the migration in `tests/db-setup.mjs` and `tests/database.test.mjs`; run the new test file and `tests/database.test.mjs` — expected PASS.
- [ ] **Step 5: Add** `'event_rejected'` to `NotificationType` in `src/types/index.ts` and an icon for it in `src/app/notifications/page.tsx` (`XCircle`). Run `npx tsc --noEmit` — clean.
- [ ] **Step 6: Commit** `git add supabase/migrations/202612290001_admin_moderation.sql tests/admin-moderation.test.mjs tests/db-setup.mjs tests/database.test.mjs src/types/index.ts src/app/notifications/page.tsx && git commit -m "Admin moderation in one database step, with honest cancellation notices"`

### Task 2: Labels and list rules

**Files:**
- Create: `src/lib/admin-labels.ts`
- Test: `tests/admin-labels.test.mjs`

**Interfaces:**
- Produces:
  - `type AdminEventFilter = 'review' | 'upcoming' | 'ended' | 'cancelled' | 'rejected' | 'draft' | 'all'`
  - `ADMIN_EVENT_FILTERS: { key: AdminEventFilter; label: string }[]` in that order, labels `À examiner, À venir, Terminées, Annulées, Refusées, Brouillons, Toutes`
  - `adminEventQuery(filter): { statuses: string[] | null; ends: 'future' | 'past' | null; order: { column: 'created_at' | 'start_date' | 'end_date'; ascending: boolean } }`
  - `eventStatusLabel(status: string, endDate: string, now: number): string` — `pending_approval` → `À examiner`, published/full/closed not ended → `Publiée` / `Complète` / `Inscriptions closes`, any of those or `completed` ended → `Terminée`, `cancelled` → `Annulée`, `archived` → `Refusée`, `draft` → `Brouillon`, unknown → the raw value
  - `roleLabel(role: string): string` — `Membre, Organisateur, Organisateur vérifié, Administrateur`
  - `canCancelEvent(status: string, endDate: string, now: number): boolean`
  - `adminActionSentence(action: string, admin: string, target: string): string` — e.g. `approve_event` → `<admin> a publié « <target> »`, `reject_event` → `a refusé`, `cancel_event` → `a annulé`, `feature_event` → `a mis à la une`, `ban_user` → `a suspendu <target>`, `unban_user`, `warn_user`, `change_role`, `verify_organizer`, `reject_organizer`, `approve_organizer_access`, `reject_organizer_access`; unknown → `<admin> · <action with spaces>`
  - `likePattern(query: string): string` — trims, escapes `\`, `%`, `_` with a backslash, wraps in `%…%`; empty → `''`
  - `MODERATION_REASON_MAX = 1000`

- [ ] **Step 1: Write the failing tests** for each export with the exact labels above; include Review Focus 4 (`likePattern('50%_off,now')` → `'%50\\%\\_off,now%'`) and `canCancelEvent('published', past, now) === false`, `canCancelEvent('pending_approval', future, now) === false`.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/admin-labels.test.mjs` — FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/admin-labels.ts` (no local imports).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `git commit -m "Admin labels and list rules"` with both files.

### Task 3: Admin data calls

**Files:**
- Create: `src/services/admin.ts`

**Interfaces:**
- Consumes: Task 1 RPC, Task 2 `adminEventQuery`, `likePattern`.
- Produces:
  - `reviewEvent(eventId: string, decision: 'publish' | 'reject' | 'cancel', reason?: string): Promise<string>`
  - `searchAdminEvents(opts: { filter: AdminEventFilter; query: string; page: number }): Promise<{ events: Event[]; total: number }>` — page size `ADMIN_PAGE_SIZE = 30`, selects the admin list fields plus `organizer:profiles!organizer_id(id, full_name, username, avatar_url, is_verified, email)`, `images`, `wilaya`, `city`, `category`, `agenda`
  - `countActiveParticipants(eventId: string): Promise<number>` — statuses `pending, waitlisted, approved, payment_pending, paid, confirmed, checked_in`
  - `getAdminQueue(): Promise<{ events: Event[]; organizerRequests: number; reports: AdminReport[] }>` — pending outings oldest first (limit 20), pending organizer access requests count, pending reports (limit 10)
  - `getAdminReports(): Promise<AdminReport[]>` where `AdminReport = Report & { event_title?: string; member_name?: string; reporter_name?: string }` — names looked up in one `events` and one `profiles` query each
  - `getAdminActivity(): Promise<{ id: string; sentence: string; reason: string | null; created_at: string }[]>` — last 100 `admin_actions`, admin and target names resolved, sentence from `adminActionSentence`

- [ ] **Step 1: Implement** the module; throw Supabase errors so callers can show them.
- [ ] **Step 2: Run** `npx tsc --noEmit` — clean.
- [ ] **Step 3: Commit** `git commit -m "Admin data calls"`.

### Task 4: Review panel and reason dialog

**Files:**
- Create: `src/components/admin/EventReviewPanel.tsx`, `src/components/admin/ModerationDialog.tsx`

**Interfaces:**
- Consumes: Task 2 labels, Task 3 `reviewEvent`, `countActiveParticipants`; existing `featureEvent` + `admin_actions` insert for featuring.
- Produces:
  - `EventReviewPanel({ event, onClose, onChanged }: { event: Event | null; onClose(): void; onChanged(): void })` — `Modal size="xl"`: photos, French status, organizer (name, email, link to `/profile/<username>`), date and time, meeting point / address / wilaya / maps link, price, payment methods and deadline, capacity, approval and waitlist, women-only / family / ages, description, what to bring, included, rules, safety notes, cancellation policy, agenda, rejection reason when refused. Footer actions by state: under review → `Publier`, `Refuser`; `canCancelEvent` → `Annuler la sortie`; published → `Mettre à la une` / `Retirer de la une`; always `Voir la page`.
  - `ModerationDialog({ mode, event, onClose, onDone }: { mode: 'reject' | 'cancel' | null; ... })` — textarea (required, counter, max 1000); for cancel, loads `countActiveParticipants` and shows `<n> personne(s) inscrite(s) seront prévenue(s).` before the confirm button `Annuler la sortie` (danger); reject confirm `Refuser la sortie`. Shows the database error text on failure.
- [ ] **Step 1: Implement** both components.
- [ ] **Step 2: Run** `npx tsc --noEmit` and `npx eslint src/components/admin` — no new errors.
- [ ] **Step 3: Commit** `git commit -m "Admin review panel and reason dialog"`.

### Task 5: Sorties list, À traiter, Signalements, Activité

**Files:**
- Create: `src/components/admin/AdminEvents.tsx`, `src/components/admin/AdminQueue.tsx`, `src/components/admin/AdminReports.tsx`, `src/components/admin/AdminActivity.tsx`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `AdminEvents({ initialFilter }: { initialFilter?: AdminEventFilter })` — search (300 ms debounce, `likePattern`), filter chips from `ADMIN_EVENT_FILTERS`, total count, rows (cover or wilaya code, title, organizer, Algiers date, wilaya, status label, `n / max`), `Afficher plus` paging; row opens `EventReviewPanel`.
  - `AdminQueue({ onOpenTab }: { onOpenTab(tab: AdminTab): void })` — sections `Sorties à examiner`, `Demandes organisateur`, `Signalements`, each with its count and action; all empty → `Rien à traiter`.
  - `AdminReports({ onWarn, onBan })` — reason, description, outing title (opens panel) or member name, reporter, date; actions `Résolu`, `Classer sans suite`, `Avertir`, `Suspendre`.
  - `AdminActivity()` — sentences, reason, date.
- [ ] **Step 1: Implement** the four components.
- [ ] **Step 2: Run** `npx tsc --noEmit` — clean.
- [ ] **Step 3: Commit** `git commit -m "Admin queue, outings list, reports and activity"`.

### Task 6: Admin page shell and cleanup

**Files:**
- Modify: `src/app/(admin)/admin/page.tsx`
- Test: `tests/admin-screens.test.mjs`

**Interfaces:**
- Consumes: Task 5 components; existing `OrganizerAccessRequests`, `RuntimeErrors`.
- Produces: `type AdminTab = 'queue' | 'events' | 'users' | 'reports' | 'organizers' | 'logs' | 'settings' | 'monitoring'`; `?tab=` accepts every key (`overview` maps to `queue`).

- [ ] **Step 1: Write the failing markup test** `tests/admin-screens.test.mjs` reading the page and components as text: page has no `Inviter` and no `.update({ status:` on events; no `hidden sm:inline` on tab labels; `RuntimeErrors` rendered only inside the monitoring branch; `ModerationDialog` is the only path to `reviewEvent(…, 'cancel'` and `'reject'`; no emoji characters (`/\p{Extended_Pictographic}/u`) in any `src/components/admin/*.tsx` or the page.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Rewrite the page**: header `Administration` + refresh; labeled tab bar (counts for À traiter, Signalements, Organisateurs); branches render the Task 5 components; Membres, Organisateurs and Paramètres keep their logic with French role labels (`roleLabel`), labeled buttons (`Détail`, `Avertir`, `Suspendre` / `Réactiver`), no stat tiles; remove the invite modal and state.
- [ ] **Step 4: Run** the full suite, `npx tsc --noEmit`, `npx eslint src` (≤ 8 warnings, 0 errors), `npx next build` — all pass.
- [ ] **Step 5: Commit** `git commit -m "Admin: labeled tabs, À traiter first, no invite"`.

### Task 7: Check in a browser and ship to preview

- [ ] **Step 1:** Local `next start`, Playwright at 390 px and 1280 px with a fake admin session (init-script cookie, mocked `/auth/v1/user` and `/rest/v1/**` incl. `rpc/admin_review_event`): À traiter, Sorties with filters, review panel, cancel dialog with participant count, reports, activity. No page errors; screenshots in the scratchpad.
- [ ] **Step 2:** Push, `aws amplifygen3 deploy -e preview`, load `/admin` on preview (redirects to login when signed out, no errors).
- [ ] **Step 3:** Ask the owner to approve applying `202612290001_admin_moderation.sql` to live and deploying production.
