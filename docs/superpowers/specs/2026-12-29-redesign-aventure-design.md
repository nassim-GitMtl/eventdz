# EventDZ redesign: "Aventure"

Date: 2026-12-29. Status: approved look (direction B), design for approval.

## Intent

The owner finds every screen old-fashioned ("archaïque") and wants the whole app modern, for all three audiences: people looking for outings (clients), organizers, and the admin team. From three mockups (A Clair, B Aventure, C Nuit) the owner picked **B · Aventure**: a full-width photo with a very large bold headline, text set on top of outing photos, bright orange with deep forest green, a dark green sidebar for the dashboards.

What reads as old today: the serif headline font (Fraunces), the cream background with brown-tinted hairlines, the outlined boxes around everything, the small text-heavy cards, and the admin's row of tabs.

Reference mockup: `direction-B.png` (home, outing on a phone, organizer dashboard), built from real product copy.

## Goals

- One modern visual system across every screen: type, color, radius, buttons, inputs, badges, navigation.
- Photo-first discovery: full-bleed home hero, outing cards with the title on the photo, an outing page that opens on a large photo.
- Organizer dashboard and admin share one app shell: forest-green sidebar on desktop, compact tabs on phones.
- Nothing about what the app does changes: same features, same copy, same data, same flows.

## Non-goals

- No new features, no database changes, no copy rewrite.
- No dark mode.
- No new photography: the coastline hero stays. Outings show their own photos, as today.
- The native iOS and Android shells are not rebuilt in this work. Their tint stays terracotta until their next build.

## Anti-goals (a failure even if it looks good)

- A booking, outing creation, check-in, payment proof or admin moderation flow breaks.
- Text contrast below 4.5:1 (white on the bright orange fails, so orange buttons carry dark text).
- Sideways scrolling on a 390 px phone.
- Arabic (right to left) screens break: Arabic keeps Noto Sans Arabic and mirrored layouts.

## Approaches considered

1. **Foundation first, then layouts, in four phases (chosen).** Change the shared tokens and building blocks (colors, font, radius, Button, Input, Badge, Modal, navigation, footer); every screen restyles at once. Then rebuild the layouts that need more than a restyle: home, outing card, outing page, explore, auth, dashboard shell, admin shell. Each phase is shippable and gets a preview deploy.
2. Screen by screen, without touching tokens. Mixed old and new looks for a long time, and more code.
3. A second stylesheet behind a switch. Twice the styles to keep in step, no benefit for a single team.

## The system

### Color (tokens in `src/app/globals.css`)

| Token | Value | Use |
|-|-|-|
| `--bg-app` | `#f3f3ef` | page background, flat (no gradient, no decorative layer) |
| `--bg-panel`, `--bg-card` | `#ffffff` | cards, panels |
| `--bg-muted` | `#e9e9e3` | soft fills, tiles, chips |
| `--ink-950` | `#10201c` | primary text |
| `--ink-800` | `#26352f` | strong secondary |
| `--ink-700` | `#46524d` | secondary text |
| `--ink-500` | `#5c6662` | muted text (≥ 4.5:1 on `--bg-app`) |
| `--line` / `--line-strong` | `rgba(16,32,28,.10)` / `rgba(16,32,28,.18)` | hairlines |
| `--brand` | `#ff6a2b` | orange fills: primary buttons, category tags, progress |
| `--brand-ink` | `#10201c` | text and icons on orange fills |
| `--brand-dark` | `#c2410c` | orange as text on light surfaces: links, active tab, focus ring |
| `--brand-light` | `#ffe3d6` | soft orange fill |
| `--forest` | `#0f2f28` | sidebar, footer, active chips, phone booking bar |
| `--forest-2` | `#1d4a40` | active item on forest |
| `--forest-ink` | `#e7efe9` | text on forest |
| `--accent` | `#1d4a40` | was teal; now the forest step |

Gradients are dropped: `--brand-gradient` and `--accent-gradient` become solid colors, so code that still names them keeps working. Status colors (success green, warning amber, danger red) stay, as soft fills with dark text. Hardcoded warm browns in components (`rgba(117,88,59,…)`, `#a89882`, `#f7ede6` and similar) move to tokens.

`theme-color` (layout viewport and `manifest.json`) becomes `--forest` `#0f2f28`, so the phone status bar is dark green rather than orange.

### Type

- Bricolage Grotesque (Google, via `next/font`) for headings and interface text; `--font-display` and `--font-ui` both point to it. Fraunces and Manrope are removed.
- Headings: weight 800, tight tracking (−0.04em large, −0.02em small). Body and labels: 400 to 600.
- Arabic: Noto Sans Arabic unchanged, zero letter spacing.
- `.section-title`, `.section-title-lg`, `.font-display` keep their names and change underneath.

### Shape and depth

- Radius: controls 14 px, cards 20 px, large panels and photos 24 to 28 px. Primary and secondary buttons are pills.
- Cards: white, one hairline, no heavy shadow. Depth comes from photos.
- Inputs: white, 14 px radius, 1.5 px `--line-strong` border, orange-dark focus ring.

### Building blocks

- **Button**: primary orange with dark text; secondary forest with light text; outline white; ghost; danger; success. Pill shape, sizes unchanged.
- **Badge**: soft fills, 8 px radius, no borders.
- **TopNav**: white bar with hairline; on the home page it sits transparent over the hero with white text. Logo: orange compass and "EventDZ" in Bricolage 800.
- **BottomNav** (phones): white, active item orange-dark.
- **Footer**: forest background.
- **Toasts**: forest background.

## Screens

### Clients

- **Home**: full-bleed hero (no rounded frame around the page) about 600 px tall on desktop, headline about 84 px desktop and 44 px phone, white search bar with an orange square search button. Then the outings section with category chips (active chip forest) and overlay cards, categories, how it works, safety, footer.
- **Outing card** (`EventCard`): photo fills a 3:4 card; dark scrim at the bottom; orange category tag top-left; heart top-right; title, place, date, price and seats in white over the scrim. Without a photo, the existing poster fills the card on forest. An ended outing shows "Sortie terminée" and no price, as today.
- **List card** (`EventListCard`): same row layout, new style.
- **Outing page**: opens on a large photo with the category tag, title and place over a scrim; round white back, share and heart buttons. Below: organizer row, three fact tiles (date and time, places left or total, meeting point or place; there is no difficulty field, so none is invented), sections. Desktop: two columns with the sticky white booking card on the right. Phone: the sticky booking bar turns forest with the orange button.
- **Explore**: big title, search and filters on white, overlay cards grid; list view uses list cards.
- **Auth** (login, register, reset, update password, setup profile): on desktop a split screen with the coastline photo on one side; on phones the form alone.
- Profile, public profile, notifications, notification settings, messages, payment proof, organizer access, contact, terms, privacy, safety, offline: restyled through the system; headings, cards and spacing aligned.

### Organizers

- **Dashboard**: new shared `AppShell`: forest sidebar (248 px) on large screens holding the dashboard sections (Mes sorties, Brouillons, Participants, Revenus, Avis, Statistiques), an orange "Créer une sortie" button and the user block. On phones and tablets the sections stay a horizontal row of pill tabs. Stat cards and panels in the new card style.
- **Create and edit outing** (six steps): progress bar in orange, new inputs and buttons, the date picker restyled.
- **Check-in**: restyled.

### Admin

- Uses the same `AppShell`: the eight sections (À traiter, Sorties, Membres, Signalements, Organisateurs, Activité, Paramètres, Suivi technique) move into the forest sidebar with their counts on large screens; phones keep the scrolling tab row. Queue, lists, review panel and reason form restyled. Behavior from the admin upgrade stays as is.

## Phases (each ends with tests, build and a preview deploy)

1. Foundation: tokens, font, global utilities, Button, Input, Badge, Modal, Avatar, EmptyState, Skeleton, DateTimePicker, TopNav, BottomNav, Footer, toasts, theme color.
2. Clients: home, cards, outing page, explore, auth, profile and the rest of the client pages.
3. Organizers: AppShell, dashboard, outing wizard, check-in.
4. Admin: AppShell for admin, admin components.

Production deploy only after the owner's yes.

## Verification

- Existing tests stay green; tests that pin old class names are updated to pin the new intent.
- New tests: token contrast (orange fill with its ink ≥ 4.5:1, `--brand-dark` and `--ink-500` on the page background ≥ 4.5:1); `theme-color` equal in layout and manifest; Fraunces and Manrope gone; no emoji; the AppShell used by dashboard and admin.
- Browser check with the local fake Supabase at 390 px and 1440 px for each phase: screenshots, no page errors, no sideways scroll, RTL spot check.

## Left to the builder

Exact spacing inside each screen, icon choices from lucide, scrim strength per photo, empty states styling, and any small layout fix a screen needs to fit the system, as long as features, copy and flows stay the same.
