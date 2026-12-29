# Aventure Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every EventDZ screen (clients, organizers, admin) the approved "Aventure" look without changing features, copy, data or flows.

**Architecture:** Tokens first: `globals.css` variables, the font and the shared building blocks change, so every screen restyles at once. Then the layouts that need more than a restyle are rebuilt: home hero, outing card, outing page, explore, auth (`AuthShell`), and one `AppShell` (forest sidebar) shared by the organizer dashboard and the admin. Four phases, each ending with a preview deploy.

**Tech Stack:** Next.js 15.5 App Router, React, Tailwind 4 (arbitrary values on CSS variables), lucide-react, `next/font/google`, node:test source tests, Playwright against the local fake Supabase.

**Spec:** `docs/superpowers/specs/2026-12-29-redesign-aventure-design.md` (mockup: scratchpad `direction-B.png`)

## Global Constraints

- Tokens, exact: `--bg-app #f3f3ef`, `--bg-panel/--bg-card #ffffff`, `--bg-muted #e9e9e3`, `--ink-950 #10201c`, `--ink-800 #26352f`, `--ink-700 #46524d`, `--ink-500 #5c6662`, `--line rgba(16,32,28,.10)`, `--line-strong rgba(16,32,28,.18)`, `--brand #ff6a2b`, `--brand-ink #10201c`, `--brand-dark #c2410c`, `--brand-light #ffe3d6`, `--forest #0f2f28`, `--forest-2 #1d4a40`, `--forest-ink #e7efe9`, `--accent #1d4a40`.
- Status tokens (added): `--success #1f7a4c`, `--success-soft #e3f3ea`, `--warning #9a6408`, `--warning-soft #fbf0d9`, `--danger #b42318`, `--danger-soft #fdecea`.
- Text on an orange fill is `var(--brand-ink)`, never white. Orange as text on light surfaces is `var(--brand-dark)`.
- Font: Bricolage Grotesque for `--font-display` and `--font-ui`; Noto Sans Arabic unchanged for `[dir="rtl"]`. Headings weight 800, tracking −0.04em large / −0.02em small.
- Radius: `--radius-sm 10px`, `--radius-md 14px`, `--radius-lg 14px`, `--radius-xl 18px`, `--radius-2xl 20px`, `--radius-3xl 28px`. Primary and secondary buttons are pills (`rounded-full`).
- `theme-color` = `#0f2f28` in `src/app/layout.tsx` viewport and `public/manifest.json`.
- No gradients other than neutral photo scrims; no emoji; no new copy; no feature or data change; use logical properties (`start-`, `end-`, `ps-`, `pe-`, `ms-`, `me-`) so Arabic mirrors.
- Every phase ends green: `node --experimental-strip-types --test tests/*.test.mjs`, `npx tsc --noEmit`, `npx next lint` (baseline 8 warnings, 0 errors), `npx next build`.
- Production deploy only on the owner's yes. Preview deploys: `aws amplifygen3 deploy -e preview`.

## Review Focus

- Arabic (`dir="rtl"`): sidebar, card overlays and hero must mirror. Pinned by the logical-properties scan in Task 3, Task 6 and Task 11.
- A long outing title (80+ characters) over a photo must not cover the card: overlay title clamps to 2 lines. Pinned in Task 6.
- An outing without photos must still read: poster fills the card on forest, scrim still applied. Pinned in Task 6.
- A 320–360 px phone: hero headline and search must fit with no sideways scroll. Pinned by the browser check widths in Task 5 and the phase checks.
- Many shell sections with counts on a phone: the tab row scrolls inside itself, the page does not. Pinned in Task 11 (`overflow-x-auto`) and the browser scrollWidth check.

## Browser check (used at the end of each phase)

Fake Supabase: `node /private/tmp/claude-501/s/442568977369/scratchpad/admin-check/mock-supabase.mjs` (port 54399). Site: `NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-test-key npx next dev -p 3200`. Screenshot the phase's pages at 390×844 and 1440×900 (home also at 360), assert `document.documentElement.scrollWidth <= innerWidth`, no `pageerror`, and look at every screenshot. Stop both servers afterwards.

---

## Phase 1: Foundation

### Task 1: Tokens, font, theme color

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.tsx`, `public/manifest.json`
- Create: `tests/design-system.test.mjs`
- Modify: `tests/interface.test.mjs` (contrast assertion)

**Interfaces:**
- Produces: CSS variables listed in Global Constraints; `--font-display` and `--font-ui` both Bricolage Grotesque.

- [ ] **Step 1: Write the failing tests** in `tests/design-system.test.mjs` (reuse the `luminance`/`contrast` helpers from `interface.test.mjs`):
  - `orange fills carry dark text at 4.5:1`: `contrast(token('brand'), token('brand-ink')) >= 4.5`.
  - `orange text and muted text read on the page and on cards`: `contrast(token('brand-dark'), token('bg-app')) >= 4.5`, `contrast(token('brand-dark'), '#ffffff') >= 4.5`, `contrast(token('ink-500'), token('bg-app')) >= 4.5`.
  - `forest surfaces carry light text`: `contrast(token('forest'), token('forest-ink')) >= 4.5`, `contrast(token('forest-2'), token('forest-ink')) >= 4.5`.
  - `token values match the spec`: each Global Constraints hex token equals its value.
  - `theme color is the forest in layout and manifest`: layout matches `themeColor: '#0f2f28'`, manifest JSON `theme_color === '#0f2f28'`.
  - `the serif is gone`: layout does not match `/Fraunces|Manrope/` and matches `/Bricolage_Grotesque/`.
  - `the page background is flat`: globals.css does not match `/body::before/` and not `/linear-gradient\(180deg, #fbfaf7/`.
  - In `tests/interface.test.mjs` replace `contrast(token('brand'), '#ffffff') >= 4.5` with `contrast(token('brand'), token('brand-ink')) >= 4.5`.
- [ ] **Step 2: Run** `node --experimental-strip-types --test tests/design-system.test.mjs tests/interface.test.mjs` — Expected: FAIL on token values, theme color, fonts.
- [ ] **Step 3: Implement.** Set the tokens; `--brand-gradient` and `--accent-gradient` become `linear-gradient(var(--brand), var(--brand))` / `linear-gradient(var(--accent), var(--accent))`; `--brand-glow: rgba(194,65,12,.18)`; body background `var(--bg-app)`, delete `body::before`; `.font-display`, `.section-title`, `.section-title-lg` use `var(--font-display)` weight 800 with the spec tracking; replace the warm `rgba(117/125/140,…)` in utilities with `var(--line)`; `layout.tsx` loads `Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' })` and sets `--font-ui` to the same family (second `variable` instance or a CSS alias `--font-ui: var(--font-display)`); toaster background `#0f2f28`; `themeColor` and manifest `theme_color` `#0f2f28`.
- [ ] **Step 4: Run** the two test files, then the full suite — Expected: design-system and interface PASS; note any other failures for Task 2–4 (gradient test is updated in Task 5).
- [ ] **Step 5: Commit** `Design: Aventure tokens, Bricolage Grotesque, forest theme color`.

### Task 2: Building blocks

**Files:**
- Modify: `src/components/ui/Button.tsx`, `Badge.tsx`, `Input.tsx`, `Modal.tsx`, `Avatar.tsx`, `EmptyState.tsx`, `Skeleton.tsx`, `DateTimePicker.tsx`
- Test: `tests/design-system.test.mjs`

**Interfaces:**
- Consumes: Task 1 tokens.
- Produces: unchanged component APIs (`Button` variants `primary|secondary|outline|ghost|danger|success`, sizes `sm|md|lg|xl`; `Badge` variants unchanged).

- [ ] **Step 1: Write the failing tests:**
  - `primary buttons are orange pills with dark text`: Button source matches `/primary: '[^']*bg-\[var\(--brand\)\][^']*text-\[var\(--brand-ink\)\]/` and base matches `/rounded-full/`; `secondary` matches `bg-\[var\(--forest\)\]` and `text-\[var\(--forest-ink\)\]`.
  - `no white text on an orange fill anywhere`: for every `.tsx` under `src`, no `className` string (quoted or template literal) contains both `bg-[var(--brand)]` and `text-white`.
  - `badges are borderless soft fills`: Badge source does not match `/\bborder\b(?!-)/` in its variants and uses `var(--success-soft)`, `var(--warning-soft)`, `var(--danger-soft)`.
- [ ] **Step 2: Run** — Expected: FAIL (primary is `text-white`, rounded-xl; several files pair orange with white).
- [ ] **Step 3: Implement.** Restyle the eight components per the spec (inputs 14 px radius, 1.5 px `--line-strong`, focus ring `--brand-dark`; modal radius 24 px; badges 8 px radius soft fills); then fix every `bg-[var(--brand)] … text-white` across `src` to `text-[var(--brand-ink)]`.
- [ ] **Step 4: Run** the full suite — Expected: PASS except tests owned by Tasks 3–5.
- [ ] **Step 5: Commit** `Design: Aventure buttons, inputs, badges and dialogs`.

### Task 3: App chrome (logo, top bar, bottom bar, footer)

**Files:**
- Create: `src/components/layout/Logo.tsx`
- Modify: `src/components/layout/TopNav.tsx`, `BottomNav.tsx`, `Footer.tsx`, `src/components/layout/AppMain.tsx`
- Test: `tests/design-system.test.mjs`

**Interfaces:**
- Produces: `export function Logo({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string })`: orange compass + "EventDZ" in weight 800 (`tone='light'` → white text).
- Produces: `TopNav` is transparent with white text when `pathname === '/'` and the page is scrolled less than 24 px, solid white with hairline otherwise.

- [ ] **Step 1: Write the failing tests:**
  - `one logo everywhere`: TopNav and Footer import `Logo`; neither contains `font-display text-2xl">Event<span`.
  - `the home bar sits over the hero`: TopNav matches `/pathname === '\/'/` and `/scrollY/`, and `/text-white/` in the transparent branch.
  - `footer is forest`: Footer matches `bg-\[var\(--forest\)\]`.
  - `chrome mirrors in Arabic`: TopNav, BottomNav, Footer, Logo contain no `\b(left|right|ml|mr|pl|pr)-` classes.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Logo; TopNav scroll listener (`window.scrollY < 24`) with passive listener and cleanup, transparent variant only on `/`; BottomNav white with active `--brand-dark`; Footer forest with `--forest-ink` text; `AppMain` gives `/` no top padding (`pt-0`) so the hero starts under the transparent bar, other pages keep theirs.
- [ ] **Step 4: Run** full suite — Expected: PASS except Task 4–5 owned tests.
- [ ] **Step 5: Commit** `Design: Aventure logo, navigation and footer`.

### Task 4: Warm color sweep

**Files:**
- Modify: every `src/**/*.tsx` holding the colors below (28 files today), `src/app/globals.css` (status tokens)
- Test: `tests/design-system.test.mjs`

- [ ] **Step 1: Write the failing test** `no leftover warm browns`: no file under `src` matches `/rgba\((117|125|140|150|104|120|69), ?(88|95|108|122|79|94|49)|#a89882|#f7ede6|#f3ebe0|#e8dcc9|#e8c4bd|#b5ada4|#8a5628|rgba\(216, ?109, ?56|rgba\(22, ?16, ?12|#fbfaf7|#fffdf9/i`; and red/green literals `#bf442d|#a43226|#16a34a|#17665f` are replaced by `var(--danger)` / `var(--success)` tokens.
- [ ] **Step 2: Run** — Expected: FAIL listing files.
- [ ] **Step 3: Implement.** Add status tokens to `:root`; replace each literal with the closest token (`--line`, `--bg-muted`, `--brand-light`, `--ink-500`, `--danger`, `--danger-soft`, `--success`, `--success-soft`, `--warning`, `--warning-soft`); photo scrims become `rgba(0,0,0,…)`.
- [ ] **Step 4: Run** full suite + `npx tsc --noEmit` + `npx next lint` + `npx next build` — Expected: green (gradient and home-discovery pins are rewritten in Task 5; if they fail now because of token renames only, update them here with a ledger ruling).
- [ ] **Step 5: Commit** `Design: replace leftover warm colors with tokens`.
- [ ] **Step 6: Phase check.** Browser check on `/`, `/explore`, an outing, `/login`, `/dashboard`, `/admin`; `aws amplifygen3 deploy -e preview`; tell the owner the preview is up.

## Phase 2: Clients

### Task 5: Home

**Files:**
- Modify: `src/app/page.tsx`, `src/components/layout/LandingHero.tsx`, `src/components/events/HomeDiscovery.tsx`, `CategoriesSection.tsx`, `src/components/layout/HowItWorksSection.tsx`, `SafetySection.tsx`
- Modify: `tests/home-discovery.test.mjs`, `tests/gradient-styles.test.mjs`

- [ ] **Step 1: Rewrite the pinned tests to the new intent:**
  - home-discovery: replace `assert.match(hero, /text-\[1.75rem\]/)` with `/text-\[2.75rem\]/` (phone) and `/lg:text-\[5.25rem\]/` (desktop); keep every behavioral assertion.
  - gradient-styles → rename test `brand actions are solid orange with dark text`: hero, login and register sources do not include `--brand-gradient`, do include `bg-[var(--brand)]` and `text-[var(--brand-ink)]`; keep `aria-label={t('explore')}`.
  - add `home has no frame`: `page.tsx` does not match `/app-frame/`; hero matches `/min-h-\[(5[2-9]|6\d)\dpx\]|h-\[(5[2-9]|6\d)\dpx\]|lg:min-h-\[600px\]/` (full-bleed, about 600 px desktop).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Full-bleed hero (edge to edge, `lg:min-h-[600px]`, ~520 px phone), headline `text-[2.75rem] sm:text-[4rem] lg:text-[5.25rem]` weight 800 leading .92, the 58-wilayas pill, subtitle, white search bar radius 18 px with orange square submit (dark icon); home page drops `app-page`/`app-frame` wrappers and lays sections in `page-shell`; HomeDiscovery heading + chips (active chip `--forest`), overlay cards from Task 6; categories as tiles; how-it-works and safety restyled (no outlined box around the whole section).
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: Aventure home`.

### Task 6: Outing cards

**Files:**
- Modify: `src/components/events/EventCard.tsx`, `EventPoster.tsx`
- Test: `tests/design-system.test.mjs`

**Interfaces:**
- Produces: unchanged `EventCard` / `EventListCard` props (`event`, `onSave?`, `isSaved?`, `className?`, `ended?`).

- [ ] **Step 1: Write the failing tests** (`EventCard` source):
  - `cards put the text on the photo`: matches `/aspect-\[3\/4\]/`, a scrim `/bg-gradient-to-t from-black/`, the category tag `/bg-\[var\(--brand\)\][^"]*text-\[var\(--brand-ink\)\]/`.
  - `long titles clamp`: overlay `<h3` className contains `line-clamp-2`.
  - `cards without a photo still read`: the no-image branch renders `<EventPoster` and the scrim is outside the `image &&` condition.
  - `ended cards drop the price`: matches `ended ? ` before `formatPrice` and keeps `t('tripEnded')`.
  - `cards mirror`: no `\b(left|right|ml|mr|pl|pr)-` classes.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Overlay card per spec (photo fills, heart top-end with `aria-pressed`, title/place/date/price/seats in white over the scrim, featured badge kept); `EventPoster` on `--forest`; `EventListCard` same row layout in the new style.
- [ ] **Step 4: Run** full suite — Expected: PASS (event-structured-data `ended=` pins still hold).
- [ ] **Step 5: Commit** `Design: outing cards with text on the photo`.

### Task 7: Outing page

**Files:**
- Modify: `src/app/events/[id]/EventDetailClient.tsx`, `src/app/events/[id]/payment/page.tsx`, `src/components/events/RegistrationActions.tsx`, `PackingList.tsx`, `OutingReviews.tsx`, `FollowButton.tsx`, `EventMap.tsx`
- Test: `tests/design-system.test.mjs`

- [ ] **Step 1: Write the failing tests** (`EventDetailClient` source):
  - `the page opens on the photo`: the `<h1` sits inside the photo header block (the header element contains a scrim `from-black` and the `<h1`), with `text-white`.
  - `three fact tiles`: one tiles grid holding the date (`formatDate(event.start_date`), places (`max_participants`) and place (`meeting_point` or location label).
  - `phone booking bar is forest`: the `hide-with-keyboard fixed` bar matches `bg-\[var\(--forest\)\]`.
  - existing review-rules and structured-data pins unchanged.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** per spec: photo header (phone ~430 px, desktop wide 24 px radius) with category tag, title, place over scrim, round white back/share/heart/report buttons keeping their labels; organizer row; tiles; sections; desktop sticky white booking card; forest phone bar with orange button. Payment page and the event sub-components restyled through tokens.
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: Aventure outing page`.

### Task 8: Explore

**Files:**
- Modify: `src/app/explore/page.tsx`, `src/components/events/NoOutingsYet.tsx`, `WilayaAlerts.tsx`

- [ ] **Step 1: Write the failing test** `explore leads with a big title`: the page `<h1` className includes `section-title-lg`; the filter panel is not wrapped in `app-frame`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**: title, search and wilaya on a white panel, filter chips, overlay card grid (`EventCard`), list view with `EventListCard`; keep every behavior pinned in review-rules.
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: Aventure explore`.

### Task 9: Auth screens

**Files:**
- Create: `src/components/layout/AuthShell.tsx`
- Modify: `src/app/(auth)/login/page.tsx`, `register/page.tsx`, `reset-password/page.tsx`, `setup-profile/page.tsx`, `src/app/auth/update-password/page.tsx`

**Interfaces:**
- Produces: `export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode })`: `lg` split screen with `/hero-coastline.jpg` (`next/image`, `fill`, `sizes="50vw"`) on the start side and the `Logo`; phones show the form alone with the `Logo`.

- [ ] **Step 1: Write the failing test** `auth pages share the split screen`: each of the five pages imports and renders `<AuthShell`; AuthShell matches `/hidden[^"]*lg:block/` for the photo panel and has no `left-`/`right-` classes.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; move each page's existing heading text into `title`/`subtitle` without changing words.
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: split-screen sign-in pages`.

### Task 10: Remaining client pages

**Files:**
- Modify: `src/app/profile/page.tsx`, `profile/[username]/PublicProfileClient.tsx`, `notifications/page.tsx`, `notifications/settings/page.tsx`, `messages/page.tsx`, `organizer-access/page.tsx`, `(pages)/contact|privacy|safety|terms/page.tsx`, `offline/page.tsx`, `not-found.tsx`, `error.tsx`, `src/components/layout/PWAInstallBanner.tsx`, `src/app/globals.css`

- [ ] **Step 1: Write the failing test** `old decorative utilities are gone`: globals.css does not define and no `src` file uses `glass`, `glass-dark`, `app-pane-soft`, `text-gradient-accent`, `text-gradient-white`, `border-gradient`, `btn-glow`, `animate-float`, `animate-pulse-ring`.
- [ ] **Step 2: Run** — Expected: FAIL listing users.
- [ ] **Step 3: Implement**: remove those utilities; restyle each page through tokens (page title `section-title-lg` or `section-title`, white 20 px cards with one hairline, pill tabs where a page has tabs, forest for selected states).
- [ ] **Step 4: Run** full suite + tsc + lint + build — Expected: green.
- [ ] **Step 5: Commit** `Design: Aventure profile, messages, notifications and info pages`.
- [ ] **Step 6: Phase check.** Browser check on home (360/390/1440), explore, an outing (with and without photo), payment, login, register, profile, notifications, messages; preview deploy; tell the owner.

## Phase 3: Organizers

### Task 11: AppShell

**Files:**
- Create: `src/components/layout/AppShell.tsx`
- Modify: `src/components/layout/TopNav.tsx`, `src/components/layout/AppMain.tsx`
- Test: `tests/design-system.test.mjs`

**Interfaces:**
- Produces:
  ```ts
  export interface ShellItem { key: string; label: string; icon: LucideIcon; count?: number }
  export function AppShell(props: {
    title: string; subtitle?: string; items: ShellItem[]; active: string;
    onSelect: (key: string) => void; action?: React.ReactNode; headerExtra?: React.ReactNode; children: React.ReactNode
  }): JSX.Element
  export const SHELL_ROUTES = ['/dashboard', '/admin'] as const // exact paths
  ```
  `lg+`: fixed forest sidebar 248 px on the start side (Logo light, items as buttons with `aria-current="page"` on the active one, counts, `action` slot, a link back to `/`, the user block with avatar and name), content offset `lg:ps-[248px]`. Below `lg`: page title then a horizontal pill tab row (`overflow-x-auto no-scrollbar`, active pill forest).
- Produces: `TopNav` adds `lg:hidden` when `SHELL_ROUTES.includes(pathname)`; `AppMain` uses `lg:pt-0` there.

- [ ] **Step 1: Write the failing tests:** AppShell exports `AppShell` and `SHELL_ROUTES`; sidebar matches `bg-\[var\(--forest\)\]` and `aria-current`; phone row matches `overflow-x-auto`; no `left-`/`right-`/`pl-`/`pr-`/`ml-`/`mr-` classes; TopNav references `SHELL_ROUTES`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: shared dashboard shell with forest sidebar`.

### Task 12: Organizer dashboard

**Files:**
- Modify: `src/app/(dashboard)/dashboard/page.tsx`, `src/app/(dashboard)/dashboard/loading.tsx`

- [ ] **Step 1: Write the failing test** `dashboard uses the shell`: page renders `<AppShell` with `items={tabs` and `onSelect`, keeps the six tab keys `events|drafts|participants|revenue|reviews|analytics`, the action is the create link (`/events/create`), and stat cards no longer use `app-frame`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**: map `tabs` to `ShellItem` (lucide icons), stats row in the new card style, each tab's panel in white cards; behavior untouched.
- [ ] **Step 4: Run** full suite — Expected: PASS.
- [ ] **Step 5: Commit** `Design: organizer dashboard in the shell`.

### Task 13: Outing wizard and check-in

**Files:**
- Modify: `src/app/events/create/page.tsx`, `src/components/forms/event/Step1BasicInfo.tsx` … `Step6Publish.tsx`, `src/app/(dashboard)/dashboard/check-in/page.tsx`, `src/components/events/TicketScanner.tsx`

- [ ] **Step 1: Write the failing test** `wizard shows progress in orange`: create page has a progress bar element with `bg-[var(--brand)]` and `role="progressbar"` with `aria-valuenow`; step headings use `section-title`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; event-draft tests keep passing.
- [ ] **Step 4: Run** full suite + tsc + lint + build — Expected: green.
- [ ] **Step 5: Commit** `Design: Aventure outing wizard and check-in`.
- [ ] **Step 6: Phase check.** Browser check on `/dashboard` (each tab), `/events/create` (each step), `/dashboard/check-in`; preview deploy; tell the owner.

## Phase 4: Admin

### Task 14: Admin in the shell

**Files:**
- Modify: `src/app/(admin)/admin/page.tsx`, `src/components/admin/*.tsx`
- Modify: `tests/admin-screens.test.mjs`

- [ ] **Step 1: Update and add tests:** keep every admin-screens behavior assertion (labels, no Inviter, no direct status updates, no emoji, scrollIntoView/focus, deposit only when not free, member wrap); replace the tab-row pin with: page renders `<AppShell` with the eight labels in order (À traiter, Sorties, Membres, Signalements, Organisateurs, Activité, Paramètres, Suivi technique), counts passed as `count`, `onSelect` calls the existing tab setter that keeps `history.replaceState`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; "Actualiser" goes in `headerExtra`; admin components restyled through tokens.
- [ ] **Step 4: Run** full suite + tsc + lint + build — Expected: green.
- [ ] **Step 5: Commit** `Design: admin in the shell`.
- [ ] **Step 6: Phase check.** Browser check on every admin tab (queue, review panel open, refuse form open) at 390 and 1440, Arabic spot check on home and dashboard; preview deploy; final whole-branch review; ask the owner about production.
