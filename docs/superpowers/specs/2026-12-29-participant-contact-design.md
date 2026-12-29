# Participant contact: required name and phone, contact card, social links

Approved by the owner on 2026-12-29 ("okay" to the design below).

## Intent

Organizers need to reach the people who join their outings: before accepting them, and on the day (meeting point, delays, payment). They also want to see who someone is. So every account carries a name and a phone. The organizer opens a participant's contact card to call or WhatsApp them. Participants can add Instagram and Facebook.

## Findings that shape it

- Sign-up asks for the phone as optional. The database step that creates the profile (`handle_new_user`) keeps only the name, so a phone typed at sign-up is lost.
- `/setup-profile` follows sign-up but nothing enforces it. Email confirmation, Google sign-in, or leaving the page all skip it. On the live database both accounts have no phone (read-only count, 2026-12-29).
- `get_event_participants` already gives the organizer each participant's phone and email for every status. The dashboard shows name and email on screen, and the phone only in the CSV export.
- `profiles` has no instagram or facebook columns (only `organizer_profiles` does). The `public_profiles` view must not expose them.
- Both native apps hand `tel:` and `mailto:` to the phone, but load every https link inside the app, so `wa.me`, instagram.com and facebook.com would open in the app's web view instead of WhatsApp, Instagram or Facebook (found while planning; `EventDZWebView.swift` decidePolicyFor, `MainActivity.java` openExternal).

## Goals

1. Sign-up requires a name and an Algerian mobile number (`0[567]xxxxxxxx` or `+213[567]xxxxxxxx`). The phone is saved on the profile.
2. Any signed-in account missing a name or phone (new, Google, existing) is sent to "Complete your profile" (`/setup-profile`). Other pages stay closed until the profile is complete. Sign-in pages, the password pages and the legal pages stay reachable. After saving, the person returns to the page they wanted.
3. As a backstop, the database refuses a new registration or a rejoin when the member's profile has no phone.
4. Profile page and setup page: phone required; optional Instagram and Facebook fields that accept a link or an @username. Only instagram.com / facebook.com (also fb.com, m.facebook.com) https addresses are stored.
5. Organizer dashboard: tapping a participant opens a contact card with photo, name, status, phone, **Call** (`tel:`) and **WhatsApp** (`https://wa.me/213…`), email, Instagram and Facebook buttons, emergency contact and the participant's note. It is visible from the request on (owner's pick: "as soon as they ask"), for the outing's organizer and admins only.
6. Social links are not on the public profile. Only organizers of outings the person joined (and admins) see them.

## Non-goals

- Numbers from outside Algeria (noted to the owner; their scope stands).
- Phone verification by SMS.
- An in-app "message this participant" button on the card.
- Changing who sees the emergency contact.

## Anti-goals

- Exposing phone or social links through `public_profiles` or any anon-readable path.
- Trapping someone in a redirect loop: the gate must let `/setup-profile`, sign-in and legal pages through, and must wait until the profile has loaded.

## Approaches considered

- **A. A gate in the app around every page plus a database backstop (chosen, my call; the owner handed over the how).** A client component reads the already-loaded profile from `AuthContext` and redirects to `/setup-profile?next=…`. Joining an outing refuses a profile without a phone. Costs no extra request per page, and covers Google and existing accounts.
- **B. Middleware redirect.** It would need a profile query on every request, or a cookie that can drift from the profile.
- **C. Database refusal only.** Nothing would prompt people. They'd only find out when joining fails.

## Decisions (my calls, open to correction)

- Phones are stored normalized as `0XXXXXXXXX` with spaces removed. The client validates Algerian mobiles with the existing `validateAlgerianPhone`. The database stays as permissive as `request_organizer_access` (`^\+?[0-9]{8,15}$`) so that flow keeps working.
- `handle_new_user` also stores `raw_user_meta_data->>'phone'` when it matches that pattern, else null (the gate catches it).
- New columns `profiles.instagram` and `profiles.facebook` (text, nullable, https URL on the allowed hosts, ≤ 200 chars) get a CHECK each. `get_event_participants` adds both to the profile it returns.
- Both apps open links to wa.me, api.whatsapp.com, instagram.com, facebook.com, m.facebook.com and fb.com (with or without www) outside the app. It's a fixed list of hosts, so Google sign-in redirects stay in the app. The iPhone app needs a reinstall to get it.
- The card is the existing `Modal` component. New copy is French, like the rest of the dashboard.
- Pure helpers (`isProfileComplete`, `normalizePhone`, `whatsappLink`, `normalizeSocialLink`) live in a new import-free `src/lib/profile-contact.ts`, so node tests can load them.

## Rollout

One migration. DB tests cover it (`tests/db-setup.mjs` fixtures get phones). Then tests, lint, build, and a preview deploy. The migration goes to the live database and production only with the owner's yes.
