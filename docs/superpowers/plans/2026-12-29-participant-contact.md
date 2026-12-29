# Participant Contact Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every account has a name and an Algerian phone. Organizers open a participant's contact card to call or WhatsApp them. Members can add Instagram and Facebook. Unread messages show on the Messages tab.

**Architecture:** Pure helpers in an import-free `src/lib/profile-contact.ts`. One migration adds the social columns, the phone/social checks, phone capture at sign-up, a join-time phone backstop, and the social links in `get_event_participants`. A client `ProfileGate` sends incomplete accounts to `/setup-profile?next=…`. The dashboard opens a `Modal` contact card. Both native shells open WhatsApp, Instagram and Facebook links outside the app.

**Tech Stack:** Next.js 15.5 App Router, React, Tailwind 4 tokens, Supabase (Postgres, RLS, PGlite tests), node:test with `--experimental-strip-types`, SwiftUI/WKWebView, Android Java WebView.

**Spec:** `docs/superpowers/specs/2026-12-29-participant-contact-design.md`

## Global Constraints

- Algerian mobiles only. Stored form `0[567]XXXXXXXX` (10 digits). Accepted input forms: `0…`, `+213…`, `00213…`, with spaces, dots, dashes or parentheses.
- The DB phone check stays as permissive as `request_organizer_access`: `phone IS NULL OR phone ~ '^\+?[0-9]{8,15}$'`.
- Social links are stored only as `https://www.instagram.com/<path>` or `https://www.facebook.com/<path>`, ≤ 200 characters.
- Social links and phone never appear in `public_profiles` or any anon-readable path.
- The contact card is visible from the request on (any participant status), to the outing's organizer and admins only, through `get_event_participants`.
- New UI copy is French, like the dashboard. No emoji icons; lucide icons; `var(--token)` classes; logical sides (`ps`/`pe`/`start`/`end`).
- A name is missing when it is blank after trimming or equals `Utilisateur` (the sign-up fallback).
- Gate passes: `/setup-profile`, `/login`, `/register`, `/reset-password`, `/auth/…`, `/privacy`, `/terms`, `/contact`, `/safety`, `/offline`.
- Supabase client writes must check errors (`if (error) throw error`); RLS-blocked writes return no error and zero rows.
- Migrations run twice in tests and must be re-runnable. The live database gets the migration only with the owner's yes.

## Review Focus

1. **Profile not loaded yet, or failed to load (null).** The gate must not redirect while `loading` or when `profile` is null, and `/setup-profile` must never redirect to itself. Task 3 test `the profile gate waits for the profile and lets setup through`.
2. **Phones typed with spaces, dots, `+213` or `00213`.** They are accepted and saved as `0XXXXXXXXX` on register, setup and profile. Task 1 test `normalizePhone accepts the usual Algerian ways of writing a mobile`.
3. **Phones already stored in another form** (`+213551234567` from organizer access, `0551 23 45 67` from the old profile page). They count as complete and still give working Call/WhatsApp links. Task 1 test `stored phones in older forms still count and still link`.
4. **Old registrations whose member has no phone** (both live accounts today). The card shows "Pas de numéro" and no dead Call/WhatsApp buttons. Task 5 test `the contact card hides call buttons when there is no phone`.
5. **Google accounts whose name fell back to `Utilisateur`, or a name of spaces.** These are incomplete, so the gate sends them to setup. Task 1 test `a fallback or blank name is not complete`.

---

### Task 1: Contact helpers

**Files:**
- Create: `src/lib/profile-contact.ts` (no imports at all, so node tests can load it)
- Test: `tests/profile-contact.test.mjs`

**Interfaces:**
- Produces:
  - `normalizePhone(input: string | null | undefined): string | null`: the `0[567]XXXXXXXX` form, or null.
  - `isProfileComplete(profile: { full_name?: string | null; phone?: string | null } | null | undefined): boolean`
  - `telLink(phone: string | null | undefined): string | null`: `tel:+213XXXXXXXXX`
  - `whatsappLink(phone: string | null | undefined): string | null`: `https://wa.me/213XXXXXXXXX`
  - `normalizeSocialLink(kind: 'instagram' | 'facebook', input: string): string | null`: `''` for blank input (clears the field), the canonical URL when valid, null when invalid.
  - `profileGateAllows(pathname: string): boolean`
  - `PROFILE_NAME_FALLBACK = 'Utilisateur'`

- [ ] **Step 1: Write the failing tests** in `tests/profile-contact.test.mjs`, importing from `'../src/lib/profile-contact.ts'`:

```js
test('normalizePhone accepts the usual Algerian ways of writing a mobile', () => {
  for (const raw of ['0551234567', '0551 23 45 67', '+213551234567', '+213 551 23 45 67', '00213551234567', '(0551) 23-45.67'])
    assert.equal(normalizePhone(raw), '0551234567')
  assert.equal(normalizePhone('0661234567'), '0661234567')
  assert.equal(normalizePhone('0771234567'), '0771234567')
  for (const bad of ['', '   ', '0451234567', '055123456', '05512345678', '+33612345678', 'abc', null, undefined])
    assert.equal(normalizePhone(bad), null)
})
test('a fallback or blank name is not complete', () => {
  assert.equal(isProfileComplete({ full_name: 'Nadia B', phone: '0551234567' }), true)
  assert.equal(isProfileComplete({ full_name: 'Utilisateur', phone: '0551234567' }), false)
  assert.equal(isProfileComplete({ full_name: '   ', phone: '0551234567' }), false)
  assert.equal(isProfileComplete({ full_name: 'Nadia', phone: null }), false)
  assert.equal(isProfileComplete(null), false)
})
test('stored phones in older forms still count and still link', () => {
  assert.equal(isProfileComplete({ full_name: 'Nadia', phone: '+213551234567' }), true)
  assert.equal(whatsappLink('0551 23 45 67'), 'https://wa.me/213551234567')
  assert.equal(telLink('+213551234567'), 'tel:+213551234567')
  assert.equal(whatsappLink(null), null)
  assert.equal(telLink('12'), null)
})
test('normalizeSocialLink keeps only real Instagram and Facebook addresses', () => {
  assert.equal(normalizeSocialLink('instagram', ''), '')
  assert.equal(normalizeSocialLink('instagram', '  '), '')
  assert.equal(normalizeSocialLink('instagram', '@nams.dz'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('instagram', 'nams_dz'), 'https://www.instagram.com/nams_dz')
  assert.equal(normalizeSocialLink('instagram', 'instagram.com/nams.dz/'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('instagram', 'http://www.instagram.com/nams.dz?igsh=abc'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('facebook', 'fb.com/nams.dz'), 'https://www.facebook.com/nams.dz')
  assert.equal(normalizeSocialLink('facebook', 'https://m.facebook.com/profile.php?id=100012345'), 'https://www.facebook.com/profile.php?id=100012345')
  assert.equal(normalizeSocialLink('facebook', 'nams.dz'), 'https://www.facebook.com/nams.dz')
  for (const bad of ['https://evil.com/instagram.com/x', 'https://instagram.com.evil.com/x', 'javascript:alert(1)', 'https://www.facebook.com/x', 'a b', 'x'.repeat(201)])
    assert.equal(normalizeSocialLink('instagram', bad), null)
  assert.equal(normalizeSocialLink('facebook', 'https://www.instagram.com/x'), null)
})
test('profileGateAllows lets sign-in, setup and legal pages through', () => {
  for (const ok of ['/setup-profile', '/setup-profile?next=%2Fexplore', '/login', '/register', '/reset-password', '/auth/callback', '/auth/update-password', '/privacy', '/terms', '/contact', '/safety', '/offline'])
    assert.equal(profileGateAllows(ok), true, ok)
  for (const closed of ['/', '/explore', '/events/abc', '/dashboard', '/profile', '/messages', '/loginx', '/setup-profiles'])
    assert.equal(profileGateAllows(closed), false, closed)
})
```

- [ ] **Step 2: Run them to see them fail**
  Run: `node --experimental-strip-types --test tests/profile-contact.test.mjs`
  Expected: FAIL, cannot find module `src/lib/profile-contact.ts`

- [ ] **Step 3: Implement the helpers in `src/lib/profile-contact.ts`.** Phone: strip `[\s().\-]`, then turn `00213` / `+213` into `0`, then match `^0[567]\d{8}$`. Social: lower-case the host only. The usernames allowed without a URL are Instagram `[A-Za-z0-9._]{1,30}` and Facebook `[A-Za-z0-9.]{1,50}`. Accept hosts `instagram.com`/`www.instagram.com`, or `facebook.com`/`www.facebook.com`/`m.facebook.com`/`fb.com`/`www.fb.com`. Drop the query string except Facebook's `profile.php?id=<digits>`. Strip the trailing slash. Reject paths with whitespace and any result over 200 characters. Gate paths: compare the pathname part (before `?`) against the exact list, plus a `/auth/` prefix.

- [ ] **Step 4: Run them to see them pass**
  Run: `node --experimental-strip-types --test tests/profile-contact.test.mjs`
  Expected: 5 passing

- [ ] **Step 5: Commit**
  `git add src/lib/profile-contact.ts tests/profile-contact.test.mjs && git commit -m "Contact helpers: Algerian phones, WhatsApp links, social links, profile gate paths"`

---

### Task 2: Database: social links, phone at sign-up, join backstop

**Files:**
- Create: `supabase/migrations/202612290002_participant_contact.sql` (wrapped in `BEGIN; … NOTIFY pgrst, 'reload schema'; COMMIT;`, re-runnable)
- Modify: `tests/db-setup.mjs` (add the migration to the list; give manager/alice/bob `phone` in `raw_user_meta_data`: `0551000001`, `0551000002`, `0551000003`)
- Modify: `tests/database.test.mjs` (add the migration after `202612290001_admin_moderation`; line ~70 inserts users with `raw_user_meta_data` `{ full_name, phone }`, phones `0551000001`…`0551000004`)
- Modify: `src/services/events.ts` (`JOIN_ERRORS` gets `[/Phone number required/i, 'Ajoutez votre numéro de téléphone à votre profil pour rejoindre une sortie.']`)
- Test: `tests/participant-contact-db.test.mjs` (uses `freshDatabase`, `ids` from `./db-setup.mjs`)

**Interfaces:**
- Produces:
  - Columns `public.profiles.instagram text`, `public.profiles.facebook text`.
  - Constraints `profiles_instagram_format` (`instagram IS NULL OR (instagram ~ '^https://www\.instagram\.com/[^[:space:]]+$' AND length(instagram) <= 200)`), `profiles_facebook_format` (same with `www\.facebook\.com`), and `profiles_phone_format` (`phone IS NULL OR phone ~ '^\+?[0-9]{8,15}$'`). Re-runnable via `DROP CONSTRAINT IF EXISTS` then `ADD`.
  - `public.handle_new_user()` (SECURITY DEFINER, `search_path = ''`) inserts `user_id`, `full_name = coalesce(nullif(trim(meta->>'full_name'),''), nullif(trim(meta->>'name'),''), 'Utilisateur')`, `email`, `role 'user'`, and `phone`. The phone is the metadata phone with `[[:space:]().-]` removed and `+213`/`00213` turned into `0`, kept only if it matches `^0[567][0-9]{8}$`, else null.
  - Trigger `require_member_phone` BEFORE INSERT OR UPDATE ON `public.event_participants`. It raises `'Phone number required'` when the operation is an INSERT, or an UPDATE from status `cancelled` to anything else, and the row's member profile has a null or blank phone. It is skipped for `auth.role() = 'service_role'` and `public.is_admin()`.
  - `public.get_event_participants(uuid)`: same contract, profile object gains `'instagram'` and `'facebook'`.
  - Error text `Phone number required` (mapped to French in `JOIN_ERRORS`).

- [ ] **Step 1: Write the failing tests** in `tests/participant-contact-db.test.mjs`:
  - `sign-up keeps a valid phone and drops an invalid one`: as service role, insert auth users `{ full_name: 'Nadia', phone: '+213 661 23 45 67' }`, `{ name: 'Google Name', phone: 'abc' }`, `{}`. Assert profile phones `'0661234567'`, `null`, `null` and names `'Nadia'`, `'Google Name'`, `'Utilisateur'`.
  - `joining an outing needs a phone on the profile`: create a user without phone. As that user, `INSERT INTO event_participants (event_id, user_id)` on `ids.free` rejects `/Phone number required/`. Set the own phone to `'0551234567'` (own update) and the insert succeeds.
  - `rejoining needs a phone too`: as alice, join `ids.free`, cancel (`UPDATE … SET status = 'cancelled'`), set own phone to null, then `SELECT public.rejoin_event($1)` rejects `/Phone number required/`.
  - `the organizer sees social links; the public never does`: alice sets instagram `'https://www.instagram.com/alice'` and facebook `'https://www.facebook.com/alice'`, then joins `ids.free`. As manager, `get_event_participants(ids.free)` → `[0].profile.instagram === 'https://www.instagram.com/alice'`, `.facebook` likewise, `.phone === '0551000002'`. `information_schema.columns` for view `public_profiles` contains none of `phone`, `instagram`, `facebook`. As bob, `get_event_participants(ids.free)` rejects `/Only the organizer/`.
  - `profiles refuse malformed phones and social links`: alice updating instagram `'https://evil.com/x'`, facebook `'http://www.facebook.com/x'` or phone `'abc'` each rejects with `/violates check constraint/`.
  - `join errors read in French`: `src/services/events.ts` source contains `/Phone number required/i` and `Ajoutez votre numéro de téléphone`.
- [ ] **Step 2: Run them to see them fail**
  Run: `node --experimental-strip-types --test tests/participant-contact-db.test.mjs`
  Expected: FAIL (column `instagram` does not exist / no `Phone number required`)
- [ ] **Step 3: Write the migration, update both fixture files and `JOIN_ERRORS`** as the Interfaces block says.
- [ ] **Step 4: Run the new tests, then the whole suite** (the fixture phones keep the older DB tests joining)
  Run: `node --experimental-strip-types --test tests/participant-contact-db.test.mjs` → 6 passing
  Run: `node --experimental-strip-types --test tests/*.test.mjs` → all passing, 0 failing
- [ ] **Step 5: Commit**
  `git add supabase/migrations/202612290002_participant_contact.sql tests/db-setup.mjs tests/database.test.mjs tests/participant-contact-db.test.mjs src/services/events.ts && git commit -m "Database: phone kept at sign-up, required to join; social links for organizers"`

---

### Task 3: Required name and phone at sign-up, and the completion gate

**Files:**
- Modify: `src/types/index.ts` (`Profile` gains `instagram: string | null; facebook: string | null`), `src/types/database.ts` (profiles Row/Insert/Update gain both, optional on Insert/Update)
- Modify: `src/app/(auth)/register/page.tsx`
- Modify: `src/app/(auth)/setup-profile/page.tsx`
- Create: `src/components/layout/ProfileGate.tsx`
- Modify: `src/app/layout.tsx` (mount `<ProfileGate />` inside `AuthProvider`, next to `<NativePushSync />`)
- Test: `tests/participant-contact-ui.test.mjs` (source-reading tests, like `tests/design-system.test.mjs`)

**Interfaces:**
- Consumes: `normalizePhone`, `isProfileComplete`, `normalizeSocialLink`, `profileGateAllows`, `PROFILE_NAME_FALLBACK` (Task 1); `safeRedirectPath(value, fallback)` from `src/lib/redirect.ts`; `useAuth()` → `{ user, profile, loading, refreshProfile }`.
- Produces: `export function ProfileGate(): null`. `/setup-profile` reads `next` from `window.location.search` inside its save handler (no `useSearchParams`, so no Suspense boundary is needed).

- [ ] **Step 1: Write the failing tests** in `tests/participant-contact-ui.test.mjs`:
  - `sign-up requires the phone`: the register source has no `facultatif`, calls `normalizePhone(`, and always sets a phone error when it returns null. The metadata sent is the normalized phone (`phone: normalizedPhone` or equivalent; assert `/data:\s*\{[^}]*phone:\s*(?!formData\.phone \|\| null)/`).
  - `setup asks for name, phone and social links and goes back where the person was going`: the setup source contains `full_name:`, `instagram:`, `facebook:`, `normalizeSocialLink(`, `normalizePhone(`, `safeRedirectPath(` and `new URLSearchParams(window.location.search)`. It prefills from `profile` (`useAuth()` destructures `profile`), and leaves out a fallback name (`PROFILE_NAME_FALLBACK`).
  - `the profile gate waits for the profile and lets setup through`: the ProfileGate source uses `isProfileComplete(`, `profileGateAllows(`, `router.replace(` and `/setup-profile?next=`. Its redirect condition includes `!loading`, `user` and `profile`. `src/app/layout.tsx` contains `<ProfileGate />`.
- [ ] **Step 2: Run them to see them fail**
  Run: `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs`
  Expected: FAIL (no ProfileGate file; register still says facultatif)
- [ ] **Step 3: Implement**
  - Register: label `t('phone')`, required; error `'Numéro algérien requis (ex : 0551234567)'`; send `normalizePhone(formData.phone)` in metadata.
  - Setup step 0, first fields: "Nom complet" (required, error `'Votre nom est requis'`), "Téléphone algérien" (required, error `'Numéro algérien requis (ex : 0551234567)'`), then "Instagram (facultatif)" and "Facebook (facultatif)" with placeholders `@votre.nom` / `facebook.com/votre.nom`, error `'Lien Instagram invalide'` / `'Lien Facebook invalide'`.
  - Setup prefill: one effect that fills empty form fields from `profile` once it loads. The save writes `full_name`, the normalized `phone`, `instagram`/`facebook` (`''` → null), and the existing fields. The update checks `error`. Then go to `safeRedirectPath(next, <existing role-based route>)`.
  - ProfileGate: on `[loading, user, profile, pathname]`, when `!loading && user && profile && !isProfileComplete(profile) && !profileGateAllows(pathname)`, call `router.replace('/setup-profile?next=' + encodeURIComponent(pathname + window.location.search))`.
- [ ] **Step 4: Run tests and type check**
  Run: `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs tests/profile-contact.test.mjs` → passing
  Run: `npx tsc --noEmit` → no output
- [ ] **Step 5: Commit**
  `git add src/types src/app/(auth)/register/page.tsx src/app/(auth)/setup-profile/page.tsx src/components/layout/ProfileGate.tsx src/app/layout.tsx tests/participant-contact-ui.test.mjs && git commit -m "Sign-up: name and phone required; incomplete accounts finish their profile first"`

---

### Task 4: Profile page: phone required, Instagram and Facebook

**Files:**
- Modify: `src/app/profile/page.tsx` (form state, the fields next to "Téléphone" at ~line 322, `handleSave` at ~line 129)
- Test: `tests/participant-contact-ui.test.mjs` (add one test)

**Interfaces:**
- Consumes: `normalizePhone`, `normalizeSocialLink` (Task 1); `Profile.instagram`/`facebook` (Task 3).

- [ ] **Step 1: Write the failing test** `the profile page keeps a phone and saves social links`: the profile source contains `normalizePhone(`, `normalizeSocialLink('instagram'`, `normalizeSocialLink('facebook'`, `instagram:` and `facebook:` inside the `.update({`, and the labels `Instagram` and `Facebook`.
- [ ] **Step 2: Run to see it fail**: `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs` → the new test fails
- [ ] **Step 3: Implement.** Initialize the form from `profile.instagram`/`profile.facebook`. On save, an invalid or empty phone shows toast `'Numéro algérien requis (ex : 0551234567)'` and saves nothing. An invalid social link shows `'Lien Instagram invalide'` / `'Lien Facebook invalide'` and saves nothing. Valid values are saved normalized (`''` → null). Fields use placeholders `@votre.nom` / `facebook.com/votre.nom` and the hint `'Visible seulement par les organisateurs de vos sorties'`.
- [ ] **Step 4: Run tests and type check**: the file passes; `npx tsc --noEmit` clean
- [ ] **Step 5: Commit** `git commit -am "Profile: phone required, Instagram and Facebook for organizers"`

---

### Task 5: Organizer contact card

**Files:**
- Create: `src/components/dashboard/ParticipantContactCard.tsx` (`'use client'`)
- Modify: `src/app/(dashboard)/dashboard/page.tsx` (participant row ~line 448)
- Test: `tests/participant-contact-ui.test.mjs` (add tests)

**Interfaces:**
- Consumes: `telLink`, `whatsappLink` (Task 1); `Modal` from `@/components/ui/Modal` (`{ isOpen, onClose, title, children, size }`); `Avatar` from `@/components/ui/Avatar`; `participantStatusLabel` from `src/lib/participant-status.ts`; `EventParticipant` with `profile.instagram`/`facebook` (Tasks 2–3).
- Produces: `export function ParticipantContactCard({ participant, onClose }: { participant: EventParticipant | null; onClose: () => void })`. It is open when `participant` is not null.

- [ ] **Step 1: Write the failing tests**
  - `the organizer opens a participant's contact card`: the dashboard imports `ParticipantContactCard`, renders it with `participant={contactFor}`, and the participant name is a `<button` with `aria-label={\`Voir la fiche de ${…}\`}` that sets `setContactFor(p)`.
  - `the contact card offers call, WhatsApp, email and social links`: the card source has the title `Fiche contact`, `telLink(`, `whatsappLink(`, `mailto:`, the labels `Appeler`, `WhatsApp`, `E-mail`, `Instagram`, `Facebook`, `Contact d’urgence`, `Message`, and `rel="noopener noreferrer"` on every `target="_blank"` link.
  - `the contact card hides call buttons when there is no phone`: the card renders `Pas de numéro`, and the Call/WhatsApp anchors sit behind a truthy check of the computed links (e.g. `{call && (` / `{whatsapp && (`).
- [ ] **Step 2: Run to see them fail**: `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs`
- [ ] **Step 3: Implement**
  - Card layout:
    - header: avatar, name, status chip;
    - the phone in `tabular-nums`;
    - a row of pill links: Appeler (`Phone` icon, orange fill with `--brand-ink` text), WhatsApp (`MessageCircle` icon), E-mail (`Mail` icon), Instagram (`Instagram` icon), Facebook (`Facebook` icon);
    - a `dl` with "Contact d’urgence" (name plus a `tel:` link) and "Message" (the participant's note, `dir="auto"`).
  - External links use `target="_blank" rel="noopener noreferrer"`.
  - Dashboard: add `const [contactFor, setContactFor] = useState<EventParticipant | null>(null)`. The name becomes a button (left-aligned, underline on hover), and the card is mounted once under the list.
- [ ] **Step 4: Run tests, type check, lint**
  `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs` passes; `npx tsc --noEmit` clean; `npx next lint` exit 0 with no new warnings beyond the 8 baseline
- [ ] **Step 5: Commit** `git add src/components/dashboard/ParticipantContactCard.tsx 'src/app/(dashboard)/dashboard/page.tsx' tests/participant-contact-ui.test.mjs && git commit -m "Dashboard: participant contact card with call, WhatsApp and social links"`

---

### Task 6: Apps open WhatsApp, Instagram and Facebook outside the app

**Files:**
- Modify: `mobile/ios/EventDZ/Web/EventDZWebView.swift` (`decidePolicyFor` and `createWebViewWith`)
- Modify: `mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java` (`openExternal`)
- Test: `tests/participant-contact-ui.test.mjs` (add one source test)

**Interfaces:**
- Produces: the same host list in both apps: `wa.me`, `api.whatsapp.com`, `instagram.com`, `www.instagram.com`, `facebook.com`, `www.facebook.com`, `m.facebook.com`, `fb.com`, `www.fb.com`.

- [ ] **Step 1: Write the failing test** `both apps send WhatsApp, Instagram and Facebook links to their own apps`: each of the two sources contains every host in the list above. The Swift source calls `UIApplication.shared.open(` in the https branch for those hosts. The Java source returns `true` after `ACTION_VIEW` for them.
- [ ] **Step 2: Run to see it fail**: `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs`
- [ ] **Step 3: Implement.**
  - iOS: a `static let externalHosts: Set<String>`. In `decidePolicyFor` (before the `targetFrame == nil` load) and in `createWebViewWith`, an https URL whose lower-cased host is in the set goes to `UIApplication.shared.open` and the navigation is cancelled.
  - Android: an `EXTERNAL_HOSTS` set, checked in `openExternal` for http/https before `return false`.
  - Every other host keeps today's behavior, so Google sign-in stays in the app.
- [ ] **Step 4: Run the test, then build both apps**
  - `node --experimental-strip-types --test tests/participant-contact-ui.test.mjs` passes
  - iOS: `xcodebuild -project mobile/ios/EventDZ.xcodeproj -scheme EventDZ -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath /private/tmp/claude-501/s/442568977369/scratchpad/ios-dd build` → `BUILD SUCCEEDED`
  - Android: with `JAVA_HOME`/`ANDROID_HOME` as in `mobile/README.md`, `cd mobile/android && $G :app:assembleDebug --console=plain` → `BUILD SUCCESSFUL`
- [ ] **Step 5: Commit** `git add mobile/ios/EventDZ/Web/EventDZWebView.swift mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java tests/participant-contact-ui.test.mjs && git commit -m "Apps: WhatsApp, Instagram and Facebook links open in their own apps"`

---

### Task 7: Unread count on the Messages tab

Added 2026-12-29 at the owner's request ("notifications should be on messages directly", then "Count on both"): new messages show as a count on the Messages tab and stay in the bell.

**Files:**
- Modify: `src/contexts/ActivityContext.tsx` (context value gains `unreadMessages: number | null`)
- Modify: `src/components/layout/BottomNav.tsx` (badge on the Messages icon)
- Modify: `src/components/layout/TopNav.tsx` (badge after the Messages link label, `md+`)
- Modify: `src/app/messages/page.tsx` (opening a chat clears its message alerts)
- Test: `tests/message-count.test.mjs` (source-reading tests)

**Interfaces:**
- Produces: `useActivity()` → `{ unread, unreadMessages, revision, refresh }`. `unreadMessages` counts the member's notifications with `type = 'new_message'` and `is_read = false`, fetched in the same effect as `unread` (same `revision`, same realtime refresh).
- Consumes: the existing `notifications` own-update rule (the notifications page already marks rows read).

- [ ] **Step 1: Write the failing tests** in `tests/message-count.test.mjs`:
  - `the activity counter also counts unread messages`: the ActivityContext source contains `unreadMessages`, `.eq('type', 'new_message')` and `.eq('is_read', false)`.
  - `the Messages tab shows the count`: BottomNav and TopNav sources read `unreadMessages` from `useActivity()`, render it capped at `99+`, and label the link `` `${…}, ${unreadMessages} non lus` `` when the count is above 0.
  - `opening a conversation clears its message alerts`: the messages page source updates `notifications` with `is_read: true` filtered by `.eq('type', 'new_message')` and `.eq('data->>chat_id', ` and then calls `refresh()` from `useActivity()`.
- [ ] **Step 2: Run to see them fail**: `node --experimental-strip-types --test tests/message-count.test.mjs`
- [ ] **Step 3: Implement.** The badge matches the bell's: `min-w-4 rounded-full bg-[var(--brand)] px-1 text-center text-[10px] font-bold leading-4 text-[var(--brand-ink)]`, absolutely placed at the icon's top end in BottomNav and inline after the label in TopNav. Clear the alerts in the messages page where it already updates `chat_members.last_read_at` for the opened chat, and check the write's `error`.
- [ ] **Step 4: Run tests and type check**: the file passes; `npx tsc --noEmit` clean
- [ ] **Step 5: Commit** `git add src/contexts/ActivityContext.tsx src/components/layout/BottomNav.tsx src/components/layout/TopNav.tsx src/app/messages/page.tsx tests/message-count.test.mjs && git commit -m "Messages tab shows unread messages; opening a chat clears its alerts"`

---

## Final checks (after Task 7)

- [ ] `node --experimental-strip-types --test tests/*.test.mjs` → all passing, 0 failing
- [ ] `npx tsc --noEmit` → no output; `npx next lint` → exit 0, 8 baseline warnings; `npx next build` → succeeds (stop the dev server first, then `rm -rf .next` before restarting it)
- [ ] Browser check with the scratchpad harness (`redesign/mock.mjs` and `check.mjs`). Give the mock member a profile with no phone and confirm `/explore` lands on `/setup-profile?next=%2Fexplore`. Fill name, phone `0551 23 45  67` and Instagram `@nams.dz`; saving returns to `/explore`. As organizer, open the dashboard participants tab, tap a name, and screenshot the card at 390 and 1440 wide.
- [ ] Preview deploy: `aws amplifygen3 deploy -e preview`. The preview shares the live database, so the gate and card only fully work there once the migration is applied. Applying the migration to live and deploying production each wait for the owner's yes.
