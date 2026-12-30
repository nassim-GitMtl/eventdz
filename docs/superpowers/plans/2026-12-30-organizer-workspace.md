# Organizer Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Organizers get their own bottom bar and a four-page dashboard where they record, correct and cancel payments, add supplements and remind unpaid members, with confirmation computed in the database so tickets follow.

**Architecture:** One migration adds a payment ledger (columns on `payments`), `registration_extras`, `payment_reminder_log` and SECURITY DEFINER functions that recompute each registration's payment state. Pure helpers in `src/lib` mirror the arithmetic and the copy. The 606-line dashboard page is split into real routes (`/dashboard`, `/dashboard/outings`, `/dashboard/outings/[id]`, `/dashboard/payments`, `/dashboard/reviews`, `/dashboard/stats`) sharing one `OrganizerShell`.

**Tech Stack:** Next.js 15.5 App Router (client pages), Supabase (Postgres plpgsql, RLS), Tailwind 4, lucide-react, react-hot-toast, node:test + PGlite.

**Spec:** docs/superpowers/specs/2026-12-30-organizer-workspace-design.md

## Global Constraints

- French UI copy exactly as the spec writes it, with the app's typographic apostrophe (’) in place of a straight one; amounts shown with `formatDA` (fr-FR grouping, ` DA` suffix).
- Every money write goes through a SECURITY DEFINER function with `SET search_path = ''` that checks `auth.uid()` is the outing's organizer or `public.is_admin()`; `REVOKE ALL ... FROM PUBLIC`, `GRANT EXECUTE ... TO authenticated` only for the public functions.
- Accepted statuses: `approved`, `payment_pending`, `paid`, `confirmed`, `checked_in`.
- `required` = `deposit_amount` for `pricing_type = 'deposit'`, else `price`; `price_total` = `price` + active supplements; `paid` = sum of confirmed payments; `rest` = max(0, `price_total` - `paid`).
- Money scope: outing status in `published`, `full`, `closed`, `completed` and `end_date > now() - interval '30 days'`.
- Manual reminder limit: one per registration per 12 hours.
- Supplement: label 1 to 80 characters after trim, amount 1 to 1 000 000. Payment note at most 500 characters. Cancel reason at most 200.
- Recordable methods: `cash`, `baridimob`, `ccp`, `bank_transfer` (labels Espèces, BaridiMob, CCP, Virement).
- The migration is idempotent (DB tests apply it twice). It reaches the live database only after the user's yes.
- Modules under `src/lib` that tests import have no imports. Tests run with `node --experimental-strip-types --test tests/*.test.mjs`.
- Lint baseline: 8 set-state-in-effect warnings, exit 0.

## Review Focus

- A participant with a recorded cash payment and then a proof: "Vérifier la preuve" must open the proof, not fail on the newest (cash) payment row. Pinned in Task 4.
- An organizer who opens `/dashboard/outings/<id>` of someone else's outing: the page shows "Sortie introuvable", and the database refuses every write. Pinned in Tasks 3 and 7.
- Cancelling a payment of a member who already checked in: status stays `checked_in`, seat count unchanged. Pinned in Task 3.
- An old notification link `/dashboard?event=<id>`: lands on the outing page. Pinned in Task 10.
- Amount typed with spaces or a decimal comma ("5 000", "2500,5"): the form keeps digits only and never sends NaN. Pinned in Task 1 (`parseAmount`).

---

### Task 1: Money and copy helpers

**Files:**
- Create: `src/lib/payment-balance.ts`
- Test: `tests/payment-balance.test.mjs`

**Interfaces:**
- Produces:
  - `type MoneyEvent = { pricing_type: 'free' | 'paid' | 'deposit'; price: number; deposit_amount: number | null }`
  - `type Balance = { required: number; priceTotal: number; paid: number; rest: number; state: 'free' | 'unpaid' | 'partial' | 'covered' }` (`covered` = `paid >= required`)
  - `paymentBalance(event: MoneyEvent, amountPaid: number | null, extrasTotal: number): Balance`
  - `formatDA(amount: number): string`
  - `balanceLine(b: Balance): string`
  - `parseAmount(input: string): number | null`
  - `RECORD_METHODS: readonly ['cash', 'baridimob', 'ccp', 'bank_transfer']`, `METHOD_LABELS: Record<string, string>`
  - `defaultMethod(eventMethods: readonly string[]): 'cash' | 'baridimob' | 'ccp' | 'bank_transfer'`
  - `inMoneyScope(event: { status: string; end_date: string }, now: number): boolean`
  - `reminderText(input: { firstName: string; title: string; dateLabel: string; rest: number; instructions: string | null }): string`
  - `paymentErrorMessage(error: unknown): string`

- [ ] **Step 1: Write the failing tests** in `tests/payment-balance.test.mjs` (import from `../src/lib/payment-balance.ts`):

```js
test('balance for a paid outing with a supplement and a partial payment', () => {
  const b = paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 5000, 2000)
  assert.deepEqual(b, { required: 12000, priceTotal: 14000, paid: 5000, rest: 9000, state: 'partial' })
})
test('deposit outing: covered once the deposit is paid, rest still owed', () => {
  const b = paymentBalance({ pricing_type: 'deposit', price: 12000, deposit_amount: 4000 }, 4000, 0)
  assert.equal(b.state, 'covered'); assert.equal(b.rest, 8000); assert.equal(b.required, 4000)
})
test('free outing and overpayment', () => {
  assert.equal(paymentBalance({ pricing_type: 'free', price: 0, deposit_amount: null }, null, 0).state, 'free')
  assert.equal(paymentBalance({ pricing_type: 'paid', price: 100, deposit_amount: null }, 150, 0).rest, 0)
  assert.equal(paymentBalance({ pricing_type: 'paid', price: 100, deposit_amount: null }, null, 0).state, 'unpaid')
})
test('formatDA and balanceLine', () => {
  assert.equal(formatDA(14000), '14\u202f000 DA')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 5000, 2000)), 'Payé 5\u202f000 DA sur 14\u202f000 DA · reste 9\u202f000 DA')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 12000, 0)), 'Payé')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 0, 0)), 'À payer 12\u202f000 DA')
})
test('parseAmount keeps digits and refuses nonsense', () => {
  assert.equal(parseAmount('5 000'), 5000); assert.equal(parseAmount('5\u202f000 DA'), 5000)
  assert.equal(parseAmount('2500,5'), 2500); assert.equal(parseAmount(''), null); assert.equal(parseAmount('abc'), null); assert.equal(parseAmount('0'), null)
})
test('default method and labels', () => {
  assert.equal(defaultMethod(['free']), 'cash'); assert.equal(defaultMethod(['stripe', 'ccp', 'cash']), 'ccp')
  assert.deepEqual(RECORD_METHODS.map(m => METHOD_LABELS[m]), ['Espèces', 'BaridiMob', 'CCP', 'Virement'])
})
test('money scope: live and recently ended outings only', () => {
  const now = Date.parse('2026-12-30T12:00:00Z')
  assert.ok(inMoneyScope({ status: 'published', end_date: '2027-01-02T00:00:00Z' }, now))
  assert.ok(inMoneyScope({ status: 'completed', end_date: '2026-12-10T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'completed', end_date: '2026-11-20T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'draft', end_date: '2027-01-02T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'cancelled', end_date: '2027-01-02T00:00:00Z' }, now))
})
test('reminder text, with and without instructions', () => {
  const base = { firstName: 'Amine', title: 'Bivouac au Tassili', dateLabel: 'Sam. 11 janv.', rest: 9000 }
  assert.equal(reminderText({ ...base, instructions: null }), 'Bonjour Amine, petit rappel pour « Bivouac au Tassili » (Sam. 11 janv.) : il reste 9\u202f000 DA à régler. Merci !')
  assert.equal(reminderText({ ...base, instructions: ' BaridiMob 0021 ' }), 'Bonjour Amine, petit rappel pour « Bivouac au Tassili » (Sam. 11 janv.) : il reste 9\u202f000 DA à régler. BaridiMob 0021 Merci !')
})
test('database errors become French', () => {
  const cases = { 'Reminder already sent recently': 'Déjà relancé il y a moins de 12 h', 'Amount exceeds the rest': 'Le montant dépasse le reste à payer', 'Free outing': 'Sortie gratuite : rien à encaisser', 'Registration not accepted': 'Ce participant n’est pas accepté', 'Extra already paid': 'Annulez d’abord un paiement : le membre a déjà payé plus que le nouveau total.', 'Nothing left to pay': 'Rien à payer pour ce participant', 'Outing closed for payments': 'Cette sortie est terminée depuis plus de 30 jours', 'Only the organizer can manage payments': 'Seul l’organisateur peut gérer les paiements', 'Invalid amount': 'Montant invalide', 'Invalid label': 'Libellé invalide (1 à 80 caractères)', 'Payment already cancelled': 'Ce paiement est déjà annulé' }
  for (const [message, french] of Object.entries(cases)) assert.equal(paymentErrorMessage({ message }), french)
  assert.equal(paymentErrorMessage(new Error('boom')), 'Une erreur est survenue. Réessayez.')
})
```

- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/payment-balance.test.mjs` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/lib/payment-balance.ts` with the Interfaces signatures. `formatDA` uses `Math.round(amount).toLocaleString('fr-FR') + ' DA'`. `parseAmount` drops everything after a `,` or `.`, strips non-digits, returns null for empty or 0. `paymentErrorMessage` matches by `includes` on `error.message` like `checkInErrorMessage`. `inMoneyScope` uses 30 × 86 400 000 ms.
- [ ] **Step 4: Run** the same command — Expected: PASS (9 tests).
- [ ] **Step 5: Commit** `git add src/lib/payment-balance.ts tests/payment-balance.test.mjs && git commit -m "Payments: balance, amount and copy helpers"`

### Task 2: Organizer navigation helpers

**Files:**
- Create: `src/lib/organizer-nav.ts`
- Test: `tests/organizer-nav.test.mjs`

**Interfaces:**
- Produces:
  - `ORGANIZER_TABS: readonly { href: string; label: string }[]` = `/dashboard` Tableau de bord, `/dashboard/outings` Sorties, `/events/create` Créer, `/dashboard/payments` Paiements, `/messages` Messages
  - `ORGANIZER_SIDEBAR: readonly { key: string; href: string; label: string }[]` = overview `/dashboard` Aperçu, outings `/dashboard/outings` Sorties, payments `/dashboard/payments` Paiements, reviews `/dashboard/reviews` Avis, stats `/dashboard/stats` Statistiques
  - `activeHref(pathname: string, hrefs: readonly string[]): string | null` — longest href equal to the path or a prefix followed by `/`
  - `isShellRoute(pathname: string | null): boolean` — `/admin`, `/dashboard`, or `/dashboard/...` except `/dashboard/check-in`
  - `bottomNavHidden(pathname: string | null): boolean` — hidden on `/login`, `/register`, `/reset-password`, `/auth/update-password`, `/setup-profile`, `/admin`, `/dashboard/check-in`

- [ ] **Step 1: Write the failing tests:**

```js
test('active tab is the longest matching path', () => {
  const hrefs = ORGANIZER_TABS.map(t => t.href)
  assert.equal(activeHref('/dashboard', hrefs), '/dashboard')
  assert.equal(activeHref('/dashboard/outings/123', hrefs), '/dashboard/outings')
  assert.equal(activeHref('/dashboard/paymentsx', hrefs), '/dashboard')
  assert.equal(activeHref('/explore', hrefs), null)
})
test('organizer bar items in order', () => {
  assert.deepEqual(ORGANIZER_TABS.map(t => t.label), ['Tableau de bord', 'Sorties', 'Créer', 'Paiements', 'Messages'])
  assert.deepEqual(ORGANIZER_SIDEBAR.map(t => t.label), ['Aperçu', 'Sorties', 'Paiements', 'Avis', 'Statistiques'])
})
test('shell routes and where the bar hides', () => {
  for (const p of ['/admin', '/dashboard', '/dashboard/outings', '/dashboard/outings/1', '/dashboard/payments']) assert.ok(isShellRoute(p), p)
  for (const p of ['/dashboard/check-in', '/', '/dashboardx', null]) assert.ok(!isShellRoute(p), String(p))
  for (const p of ['/login', '/admin', '/dashboard/check-in', '/setup-profile']) assert.ok(bottomNavHidden(p), p)
  for (const p of ['/', '/dashboard', '/dashboard/payments', '/messages']) assert.ok(!bottomNavHidden(p), p)
})
```

- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/organizer-nav.test.mjs` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/lib/organizer-nav.ts` (no imports; icons are chosen in the components).
- [ ] **Step 4: Run** — Expected: PASS (3 tests).
- [ ] **Step 5: Commit** `git commit -m "Organizer navigation helpers"` with both files.

### Task 3: Database: ledger, supplements, reminders

**Files:**
- Create: `supabase/migrations/202612300001_organizer_payments.sql`
- Modify: `tests/db-setup.mjs` (append `'202612300001_organizer_payments'` to the later-migrations list), `tests/database.test.mjs` (apply the new migration after `202612290002_participant_contact`)
- Test: `tests/organizer-payments-db.test.mjs`

**Interfaces:**
- Produces (all `public.`, SECURITY DEFINER, `search_path = ''`):
  - `record_payment(registration_id uuid, amount numeric, method public.payment_method, note text DEFAULT NULL) RETURNS public.payments`
  - `correct_payment(payment_id uuid, amount numeric, method public.payment_method, note text DEFAULT NULL) RETURNS public.payments`
  - `void_payment(payment_id uuid, reason text DEFAULT NULL) RETURNS void`
  - `add_registration_extra(registration_id uuid, label text, amount numeric) RETURNS public.registration_extras`
  - `remove_registration_extra(extra_id uuid) RETURNS void`
  - `send_payment_reminder(registration_id uuid) RETURNS void`
  - `send_payment_reminders(target_event uuid) RETURNS jsonb` (`{"sent": n, "skipped": n}`)
  - `get_organizer_registrations(target_event uuid DEFAULT NULL) RETURNS jsonb` — array; each item is `to_jsonb(ep)` plus `profile` (same keys as `get_event_participants`), `event` (`id, title, start_date, end_date, status, pricing_type, price, deposit_amount, payment_methods, payment_instructions, payment_deadline_hours, max_participants, current_participants`), `extras_total` (numeric), `last_reminder_at` (timestamptz or null). Ordered by event `start_date`, then `ep.created_at DESC`. With NULL: every outing where `organizer_id = auth.uid()`. With an id: that outing if the caller is its organizer or an admin, else `Only the organizer can manage payments`.
  - Internal, no grants: `payment_rest(ep_id uuid) RETURNS numeric`, `refresh_registration_payment(ep_id uuid) RETURNS void`, `assert_payment_manager(ep_id uuid) RETURNS public.events` (locks the event row, raises `Only the organizer can manage payments`, `Free outing`, `Registration not accepted`).
  - Replaced: `review_payment(uuid, boolean)` and `submit_payment_proof(uuid, text, text)`, same signatures.
- Exception messages (Task 1 maps them): `Only the organizer can manage payments`, `Free outing`, `Registration not accepted`, `Invalid amount`, `Amount exceeds the rest`, `Invalid payment method`, `Payment not found`, `Payment already cancelled`, `Invalid label`, `Extra not found`, `Extra already paid`, `Nothing left to pay`, `Outing closed for payments`, `Reminder already sent recently`.

Schema in the migration:
- `ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS note text CHECK (char_length(note) <= 500), recorded_by uuid REFERENCES auth.users(id), voided_at timestamptz, voided_by uuid REFERENCES auth.users(id), void_reason text CHECK (char_length(void_reason) <= 200), replaces_payment_id uuid REFERENCES public.payments(id)`.
- `DROP POLICY IF EXISTS "Payments: organizer/admin update" ON public.payments;`
- `registration_extras (id uuid PK default gen_random_uuid(), participant_id uuid NOT NULL REFERENCES event_participants ON DELETE CASCADE, event_id uuid NOT NULL REFERENCES events ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE, label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80), amount numeric(10,2) NOT NULL CHECK (amount > 0 AND amount <= 1000000), created_by uuid REFERENCES auth.users, created_at timestamptz DEFAULT now(), removed_at timestamptz)`; RLS on; SELECT policy `user_id = (select auth.uid()) OR organizer of event_id OR is_admin()`; `GRANT SELECT ON public.registration_extras TO authenticated`.
- `payment_reminder_log (id uuid PK, participant_id uuid NOT NULL REFERENCES event_participants ON DELETE CASCADE, sent_by uuid REFERENCES auth.users, sent_at timestamptz NOT NULL DEFAULT now())`, index on `(participant_id, sent_at DESC)`; RLS on; SELECT policy organizer of the registration's event or admin; `GRANT SELECT ... TO authenticated`.
- Function rules: exactly the spec's "Money rules", "Database" and notification copy (titles, bodies with `to_char(amount, 'FM999G999G990')` + ` DA`, `data = jsonb_build_object('event_id', e.id, 'payment', true)`). `record_payment` and `correct_payment` refuse amounts `<= 0` (`Invalid amount`), methods outside the four (`Invalid payment method`), amounts above the rest (for a correction: above rest + the old amount) with `Amount exceeds the rest`, and outings outside the money scope (`Outing closed for payments`). `void_payment`/`correct_payment` refuse a payment whose status is not `confirmed` (`Payment already cancelled` when `voided_at` is set, else `Payment not found`). `remove_registration_extra` raises `Extra already paid` when `paid > price_total - extra.amount`.

- [ ] **Step 1: Write the failing tests** in `tests/organizer-payments-db.test.mjs`, using `freshDatabase()`; before each paid test, as manager: `UPDATE events SET max_participants = 10, price = 12000 WHERE id = $paid`; alice joins `ids.paid` (status `approved`, payment_status `pending`).
  - `organizer records a partial then a full payment`: `record_payment(reg, 5000, 'cash', 'acompte')` → row status `confirmed`, `recorded_by = manager`, `note = 'acompte'`; registration `amount_paid = 5000`, `payment_status = 'pending'`, `status = 'approved'`; `record_payment(reg, 7000, 'baridimob')` → `amount_paid = 12000`, `payment_status = 'confirmed'`, `status = 'confirmed'`; alice has notifications titled `Paiement enregistré` with bodies matching `/^5 000 DA reçus pour « Sortie test »\. Reste : 7 000 DA\.$/` and `/Votre place est confirmée\.$/` (spaces from `FM999G999G990` are the locale group separator; compare after replacing `\s` with space).
  - `refuses outsiders, free outings, unaccepted members and overpayment`: as bob → `/Only the organizer/`; on `ids.free` → `/Free outing/`; on a `pending` registration (set `requires_approval = true` before bob joins) → `/Registration not accepted/`; `record_payment(reg, 13000, 'cash')` → `/Amount exceeds the rest/`; amount 0 → `/Invalid amount/`; method `'stripe'` → `/Invalid payment method/`; as alice `UPDATE payments SET amount = 1` affects 0 rows (policy dropped).
  - `cancelling drops the confirmation but keeps a checked-in member checked in`: pay 12000, set `start_date = now() + interval '1 hour'`, check in via `UPDATE event_participants SET status = 'checked_in'` as manager; `void_payment(pay, 'erreur')` → payment `status = 'rejected'`, `voided_at` set, `void_reason = 'erreur'`; registration `amount_paid = 0`, `payment_status = 'pending'`, `status = 'checked_in'`; `events.current_participants` unchanged; second `void_payment` → `/Payment already cancelled/`. Second case without check-in: status goes `confirmed` → `approved`.
  - `correcting keeps the history`: pay 5000 cash; `correct_payment(pay, 6000, 'ccp', 'corrigé')` → old row `rejected` + `voided_at`, new row `confirmed`, `replaces_payment_id = old.id`, `amount_paid = 6000`; correcting to 12001 → `/Amount exceeds the rest/`.
  - `supplements add to the total and never unconfirm`: pay 12000 (confirmed); `add_registration_extra(reg, 'Chambre individuelle', 2000)` → registration stays `confirmed`; `payment_rest(reg)` (as superuser) = 2000; alice can SELECT her extra, bob cannot; label `''` or 81 chars → `/Invalid label/` (or the check constraint), amount 0 → `/Invalid amount/`; pay 2000 more, then `remove_registration_extra(extra)` → `/Extra already paid/`; after voiding the 2000 payment, removal works and `removed_at` is set.
  - `manual reminders: once per 12 hours, never when nothing is owed`: `send_payment_reminder(reg)` → alice gets `Paiement à régler` with body `L’organisateur vous rappelle « Sortie test » : il reste 12 000 DA à régler.` (normalise spaces) and `data = {event_id, payment: true}`; again → `/Reminder already sent recently/`; move the log entry back 13 hours (superuser) → works again; fully paid registration → `/Nothing left to pay/`; outing ended 31 days ago → `/Outing closed for payments/`.
  - `bulk reminders skip the paid and the recently reminded`: alice unpaid, bob paid in full, a third member (insert a user with phone like `participant-contact-db.test.mjs` does for carol) reminded 1 hour ago → `send_payment_reminders(paid)` returns `{"sent": 1, "skipped": 1}` (paid members are not counted at all); as bob → `/Only the organizer/`.
  - `proofs ask for the rest and accepting sums the ledger`: pay 5000 cash; as alice upload a proof (insert `storage.objects` row with `bucket_id = 'payment-proofs'`, name `alice/<event>/x.png`, as existing proof tests do) and `submit_payment_proof(reg, path)` → new payment `amount = 7000`, status `proof_uploaded`; as manager `review_payment(reg, true)` → `amount_paid = 12000`, `payment_status = 'confirmed'`; a second scenario `review_payment(reg, false)` with an earlier 5000 → `payment_status = 'rejected'`, `amount_paid = 5000`.
  - `the organizer lists only their own outings`: a second organizer (bob promoted to `organizer` by service role, owning a new paid event with one registration) → as manager `get_organizer_registrations(NULL)` contains only `ids.free`/`ids.paid` registrations; each item has `profile.full_name`, `event.title`, `extras_total`, `last_reminder_at`; `get_organizer_registrations(bobEvent)` as manager → `/Only the organizer/`.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/organizer-payments-db.test.mjs` — Expected: FAIL (functions missing).
- [ ] **Step 3: Write the migration** (wrapped in `BEGIN; ... NOTIFY pgrst, 'reload schema'; COMMIT;` like `202612270003_payment_deadline.sql`), and add it to `tests/db-setup.mjs` and `tests/database.test.mjs`.
- [ ] **Step 4: Run** the new test file, then the whole suite — Expected: PASS, no other test broken (the existing proof and reminder tests still pass with the replaced functions).
- [ ] **Step 5: Commit** `git commit -m "Payments: ledger, supplements and reminders in the database"`.

### Task 4: Services, types and data hook

**Files:**
- Create: `src/services/organizer-payments.ts`, `src/hooks/useOrganizerBoard.ts`
- Modify: `src/types/index.ts`, `src/services/payments.ts` (`getPaymentProofUrl`)
- Test: `tests/organizer-payments-ui.test.mjs` (source checks)

**Interfaces:**
- Consumes: Task 3 function names and argument names exactly.
- Produces:
  - Types in `src/types/index.ts`: `PaymentEntry` (= `Payment` + `note`, `recorded_by`, `voided_at`, `void_reason`, `replaces_payment_id`), `RegistrationExtra` (`id, participant_id, event_id, user_id, label, amount, created_at, removed_at`), `OrganizerRegistration` (= `EventParticipant` + `event: Pick<Event, 'id'|'title'|'start_date'|'end_date'|'status'|'pricing_type'|'price'|'deposit_amount'|'payment_methods'|'payment_instructions'|'payment_deadline_hours'|'max_participants'|'current_participants'>`, `extras_total: number`, `last_reminder_at: string | null`).
  - `recordPayment(registrationId: string, amount: number, method: string, note: string): Promise<void>`
  - `correctPayment(paymentId: string, amount: number, method: string, note: string): Promise<void>`
  - `voidPayment(paymentId: string, reason: string): Promise<void>`
  - `addRegistrationExtra(registrationId: string, label: string, amount: number): Promise<void>`
  - `removeRegistrationExtra(extraId: string): Promise<void>`
  - `sendPaymentReminder(registrationId: string): Promise<void>`
  - `sendPaymentReminders(eventId: string): Promise<{ sent: number; skipped: number }>`
  - `getOrganizerRegistrations(eventId?: string): Promise<OrganizerRegistration[]>` (numbers coerced with `Number()`; `extras_total` defaults to 0)
  - `getRegistrationLedger(registrationId: string): Promise<{ payments: PaymentEntry[]; extras: RegistrationExtra[] }>` (payments ordered `created_at desc`, status in `confirmed, rejected, proof_uploaded`; extras ordered `created_at`)
  - `useOrganizerBoard(): { events: Event[]; registrations: OrganizerRegistration[]; loading: boolean; reload: () => void }` — events with the dashboard's current select (`*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)`, `organizer_id = user.id`, newest first) and `getOrganizerRegistrations()`; same stale-run guard as the dashboard (`active` flag, version counter); toast `Impossible de charger vos sorties. Réessayez en actualisant la page.` on error.

- [ ] **Step 1: Write the failing test** `the proof link opens the proof, not the newest payment`: `src/services/payments.ts` source matches `/from\('payments'\)[\s\S]{0,200}\.eq\('status', 'proof_uploaded'\)/`; and `organizer-payments.ts` source contains each rpc name from Task 3 with `throw` on error.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/organizer-payments-ui.test.mjs` — Expected: FAIL.
- [ ] **Step 3: Implement** the files above; `getPaymentProofUrl` adds `.eq('status', 'proof_uploaded')` before the order.
- [ ] **Step 4: Run** the test and `npx tsc --noEmit` — Expected: PASS, no type errors.
- [ ] **Step 5: Commit** `git commit -m "Payments: organizer services and data hook"`.

### Task 5: Bottom bar, shell routes and OrganizerShell

**Files:**
- Modify: `src/components/layout/BottomNav.tsx`, `src/components/layout/TopNav.tsx`, `src/components/layout/AppMain.tsx`, `src/components/layout/AppShell.tsx`
- Create: `src/components/dashboard/OrganizerShell.tsx`
- Test: `tests/organizer-nav.test.mjs` (source checks appended), `tests/design-system.test.mjs` (update the shell assertions)

**Interfaces:**
- Consumes: Task 2 helpers.
- Produces:
  - `ShellItem` gains optional `href?: string`; AppShell renders `<Link>` for items with `href` (with `aria-current` from `active`), buttons otherwise; new prop `mobileTabs?: boolean` (default `true`) hides the pill row when false. `onSelect` becomes optional.
  - `OrganizerShell({ title, subtitle?, headerExtra?, children }: {...})` — AppShell with `ORGANIZER_SIDEBAR` items (icons: LayoutDashboard, CalendarDays, Wallet, Star, BarChart2), `active` from `activeHref(usePathname(), sidebar hrefs)`, the existing Créer action (`/events/create`, `t('createEvent')`), `mobileTabs={false}`. For non-organizers it renders the shell with an `EmptyState` "Espace organisateur" / "Devenez organisateur pour publier vos sorties et suivre vos paiements." and action to `/organizer-access` instead of children.

- [ ] **Step 1: Write the failing source tests:** BottomNav imports `ORGANIZER_TABS`, `activeHref`, `bottomNavHidden`, renders `ORGANIZER_TABS` when `isOrganizer`, keeps the old five items otherwise (`'/organizer-access'` still present), keeps the messages badge; TopNav and AppMain use `isShellRoute(` instead of `SHELL_ROUTES).includes`; TopNav's account menu has `href="/explore"` with `Explorer les sorties`; AppShell has `mobileTabs` and `item.href`. Update `design-system.test.mjs` lines that match `SHELL_ROUTES` in TopNav/AppMain to match `isShellRoute`.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/organizer-nav.test.mjs tests/design-system.test.mjs tests/message-count.test.mjs` — Expected: FAIL on the new assertions.
- [ ] **Step 3: Implement.** BottomNav icons for the organizer bar: LayoutDashboard, CalendarDays, Plus, Wallet, MessageSquare; active item uses `activeHref(pathname, hrefs)` for both bars (participant bar keeps `/` exact). The Paiements badge is left out (ruling: it would need a second always-on query).
- [ ] **Step 4: Run** the same tests plus `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Organizers get their own bottom bar"`.

### Task 6: Payment sheet

**Files:**
- Create: `src/components/dashboard/PaymentSheet.tsx`
- Test: `tests/organizer-payments-ui.test.mjs` (append)

**Interfaces:**
- Consumes: Task 1 helpers, Task 4 services and types.
- Produces: `PaymentSheet({ registration, initialView, onClose, onChanged }: { registration: OrganizerRegistration | null; initialView?: 'summary' | 'record'; onClose: () => void; onChanged: () => void })` — a `Modal` titled with the member's name; loads `getRegistrationLedger` when opened; views: summary (spec's sheet layout, deposit line `Acompte … · Prix …`), `Encaisser` form, `Modifier` form (same form, prefilled), cancel confirmation `Annuler ce paiement de {montant} ?` with optional reason, supplement form. Every action calls the service, `toast.success` (`Paiement enregistré`, `Paiement corrigé`, `Paiement annulé`, `Supplément ajouté`, `Supplément retiré`, `Relance envoyée`), then `onChanged()` and reloads the ledger; errors go through `paymentErrorMessage`. Client check before sending: `parseAmount` result above the rest shows `Le montant dépasse le reste à payer ({formatDA(rest)})`. WhatsApp button: `whatsappLink(profile.phone)` + `?text=` + `encodeURIComponent(reminderText(...))`, `target="_blank" rel="noopener noreferrer"`, hidden when the link is null. Free outings never open the sheet.
- Callers open it with `setSheet(registration)` (optionally on the Encaisser form via `initialView?: 'summary' | 'record'`); quick actions on cards call the services directly.

- [ ] **Step 1: Write the failing source test** `the payment sheet records, corrects, cancels, adds supplements and reminds`: file contains `recordPayment(`, `correctPayment(`, `voidPayment(`, `addRegistrationExtra(`, `removeRegistrationExtra(`, `sendPaymentReminder(`, `paymentErrorMessage(`, `reminderText(`, `whatsappLink(`, `rel="noopener noreferrer"`, `Le montant dépasse le reste à payer`, `Ajouter un supplément`, `Encaisser`, `Enregistrer`.
- [ ] **Step 2: Run** the test — Expected: FAIL.
- [ ] **Step 3: Implement** the component (Modal size `md`; method chips use `RECORD_METHODS`/`METHOD_LABELS`, preselected with `defaultMethod(event.payment_methods)`; amount input `inputMode="numeric"`).
- [ ] **Step 4: Run** the test and `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Payment sheet: record, correct, cancel, supplements, reminders"`.

### Task 7: One outing page

**Files:**
- Create: `src/app/(dashboard)/dashboard/outings/[id]/page.tsx`, `src/components/dashboard/OutingParticipants.tsx`
- Modify: `src/lib/notification-link.ts`, `src/app/events/[id]/EventDetailClient.tsx` (Gérer link), `tests/check-in.test.mjs`, `tests/participant-contact-ui.test.mjs` (point at `OutingParticipants.tsx`)
- Test: notification-link test file that already covers `manage: true` (find with `grep -ln notificationLink tests`), `tests/organizer-payments-ui.test.mjs`

**Interfaces:**
- Consumes: Tasks 1, 4, 5, 6.
- Produces: page reads `id` with `useParams()`, renders `OrganizerShell` with the outing title; `OutingParticipants({ event, registrations, onChanged })` holds everything the participants tab had (search, CSV with two new columns `Payé` and `Reste`, Annonce modal, Tout accepter, proof review modal, contact card, check-in hint and Présent rule) plus filters `Tous · À accepter · Impayés · Payés · Liste d'attente` (Impayés = accepted and `rest > 0`; Payés = accepted and `rest = 0`; both only on paid outings), balance line, `Encaisser` (opens the sheet on the form), `Relancer` (direct `sendPaymentReminder`), the card opening `PaymentSheet`, and `Relancer les impayés (N)` (N = accepted, `rest > 0`, `last_reminder_at` null or older than 12 h) calling `sendPaymentReminders` and toasting `{sent} relance(s) envoyée(s)`. Header actions: Scanner (`/dashboard/check-in`, published only), Annonce, Exporter CSV, Modifier (`/events/create?edit=id`), Voir la page. Figures on paid outings: Encaissé, Reste, `Payés N / M`. Data: `useOrganizerBoard()` filtered to the outing; when the outing is not among the organizer's events: `EmptyState` "Sortie introuvable" with a link back to `/dashboard/outings`.
- `notificationLink({ manage: true, event_id })` returns `/dashboard/outings/<id>`.

- [ ] **Step 1: Write/adjust failing tests:** notification link test expects `/dashboard/outings/<uuid>` for `manage: true`; `check-in.test.mjs` and `participant-contact-ui.test.mjs` read `src/components/dashboard/OutingParticipants.tsx` (same assertions); new source assertions: OutingParticipants contains `checkInBlock(event, p, openedAt)`, `balanceLine(`, `sendPaymentReminders(`, `Relancer les impayés`, `<PaymentSheet`, `Sortie introuvable` in the page; EventDetailClient contains `/dashboard/outings/${event.id}` and no `/dashboard?event=`.
- [ ] **Step 2: Run** those test files — Expected: FAIL.
- [ ] **Step 3: Implement** (move code from `dashboard/page.tsx`; the old page keeps working until Task 10).
- [ ] **Step 4: Run** the tests, `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Dashboard: one page per outing with payments"`.

### Task 8: Outings list, reviews and stats pages

**Files:**
- Create: `src/app/(dashboard)/dashboard/outings/page.tsx`, `src/app/(dashboard)/dashboard/reviews/page.tsx`, `src/app/(dashboard)/dashboard/stats/page.tsx`, `src/components/dashboard/RepeatOutingModal.tsx`
- Test: `tests/organizer-payments-ui.test.mjs` (append)

**Interfaces:**
- Consumes: Tasks 1, 4, 5.
- Produces: outings page with sections `À venir` (published, full or closed and `end_date > now`), `Brouillons` (draft, pending_approval), `Passées` (the rest except archived), using the current row markup (status badge via `eventStatusLabel`, Voir, Modifier, Nouvelle date, Retirer for drafts with the current archive-update code) and counts `{n} inscrits`, `{n} à accepter`, `{n} impayés` from registrations; the row title links to `/dashboard/outings/<id>`. `RepeatOutingModal({ event, onClose })` holds the "Nouvelle date" modal and `scheduleEventAgain` call moved from the dashboard. Reviews page: `<OrganizerReviews organizerId={user.id} empty={…same EmptyState…} />`. Stats page: the analytics tab's three figures.

- [ ] **Step 1: Write failing source tests:** outings page contains `À venir`, `Brouillons`, `Passées`, `/dashboard/outings/${`, `<RepeatOutingModal`; reviews page contains `<OrganizerReviews organizerId={user.id} empty=`; stats page contains `Taux de remplissage`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** tests and `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Dashboard: outings, reviews and stats pages"`.

### Task 9: Paiements page

**Files:**
- Create: `src/app/(dashboard)/dashboard/payments/page.tsx`, `src/components/dashboard/PaymentRow.tsx`
- Test: `tests/organizer-payments-ui.test.mjs` (append)

**Interfaces:**
- Consumes: Tasks 1, 4, 5, 6.
- Produces: page with `RefundRequests` at the top (moved from the dashboard; ruling), figures Encaissé / Reste à encaisser / À vérifier over paid outings `inMoneyScope`, outing chips (`Toutes` first), state chips `À vérifier · Impayés · Payés`; initial state from `?filtre=a-verifier|impayes|payes` (read once from `window.location.search`, like the dashboard does today), else À vérifier when proofs exist, else Impayés. `PaymentRow({ registration, onOpen, onRemind, onReview })` shows name, outing title, `balanceLine`, `Relancé il y a {n} h` (or `min` under one hour) when `last_reminder_at` is set, and Encaisser / Relancer / Vérifier la preuve. Proof review reuses the modal from Task 7 (extract `ProofReviewModal` into `src/components/dashboard/ProofReviewModal.tsx` there if it is not already shared, and use it in both).

- [ ] **Step 1: Write failing source tests:** page contains `inMoneyScope(`, `Reste à encaisser`, `À vérifier`, `filtre`, `<RefundRequests`, `<PaymentSheet`; row contains `Relancé il y a`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** tests and `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Dashboard: payments across outings"`.

### Task 10: Overview page replaces the tabbed dashboard

**Files:**
- Modify (rewrite): `src/app/(dashboard)/dashboard/page.tsx`
- Modify: `tests/design-system.test.mjs` (`organizer dashboard uses the shell`)
- Test: `tests/organizer-payments-ui.test.mjs` (append)

**Interfaces:**
- Consumes: Tasks 1, 4, 5.
- Produces: overview per the spec: `À faire` rows (requests per outing → `/dashboard/outings/<id>`; proofs → `/dashboard/payments?filtre=a-verifier`; unpaid `{n} impayés · {formatDA(sum)}` → `/dashboard/payments?filtre=impayes`; drafts → `/dashboard/outings`), `Rien à faire pour l'instant` when empty; `Prochaine sortie` card (earliest published outing with `end_date > now`: title, `deadlineLabel(event.start_date)` as the date, `{n} inscrits / {max}` or `{n} inscrits`, `{n} payés`, `Scanner les billets` and `Gérer`); figures Encaissé / Reste à encaisser in the money scope; links `Avis` and `Statistiques`. On load, `?event=<uuid>` triggers `router.replace('/dashboard/outings/<uuid>')`.

- [ ] **Step 1: Write failing tests:** design-system test now expects `<OrganizerShell` in the overview and no `activeTab`; new assertions: page contains `router.replace(\`/dashboard/outings/`, `Rien à faire pour l’instant` (typographic apostrophe, as elsewhere in the app), `Prochaine sortie`, `Scanner les billets`, `filtre=a-verifier`, `filtre=impayes`, and no `Revenus estimés`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the new page (delete the moved code).
- [ ] **Step 4: Run** the full suite, `npx tsc --noEmit`, `npx next lint` — Expected: all pass; lint exit 0 with no new warnings beyond the baseline 8 (fewer is fine).
- [ ] **Step 5: Commit** `git commit -m "Dashboard: overview with what to do next"`.

### Task 11: Member payment page shows paid, rest and supplements

**Files:**
- Modify: `src/app/events/[id]/payment/page.tsx`
- Test: `tests/organizer-payments-ui.test.mjs` (append)

**Interfaces:**
- Consumes: Task 1 (`paymentBalance`, `formatDA`), Task 3 (RLS lets the member read own `registration_extras`).
- Produces: the page loads active extras (`removed_at is null`) for the registration; the amount to send is `required - paid` when not covered; the summary lists `Prix`, each supplement, `Déjà payé`, `Reste`; when `payment_status === 'confirmed'` and rest > 0: `Reste à régler sur place : {formatDA(rest)}`.

- [ ] **Step 1: Write failing source test:** payment page contains `paymentBalance(`, `registration_extras`, `Reste à régler sur place`, `Déjà payé`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** test + `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Members see what they paid and what is left"`.

### Task 12: Whole check and browser pass

**Files:**
- Modify (scratchpad only): `/private/tmp/claude-501/s/442568977369/scratchpad/redesign/mock.mjs` — stub `get_organizer_registrations` (rows for e3 with one partial, one proof, one paid; e9 free), `registration_extras`/`payments` table rows, and the write RPCs (record into `calls`).

- [ ] **Step 1: Run** `node --experimental-strip-types --test tests/*.test.mjs`, `npx tsc --noEmit`, `npx next lint`, `npx next build` — Expected: all pass; build lists `/dashboard/outings/[id]`, `/dashboard/outings`, `/dashboard/payments`, `/dashboard/reviews`, `/dashboard/stats`.
- [ ] **Step 2: Browser pass** with the mock and `redesign/check.mjs organizer` at 390 px and 1280 px on the five dashboard pages and `/dashboard/check-in`. Expected: organizer bar visible with 5 items on the dashboard pages and hidden on check-in; Sorties active on `/dashboard/outings/e3`; no horizontal overflow; record, correct, cancel, supplement and reminder calls appear in `/__calls` with the right arguments.
- [ ] **Step 3:** Send the user screenshots of the overview, an outing, the payment sheet and Paiements on a phone width.
- [ ] **Step 4:** Ask the user for the yes to apply `202612300001_organizer_payments.sql` to the live database, then deploy preview; production only after a second yes.
