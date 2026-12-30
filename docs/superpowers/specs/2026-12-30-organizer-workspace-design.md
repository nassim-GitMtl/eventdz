# Organizer workspace: dashboard in the bottom bar, payments that organizers record

Date: 2026-12-30 · Branch: organizer-workspace (from checkin-and-app-feel)

## Intent

The organizer asked for two things, in their words:

- "organiser should have dashboard on lower bar."
- "they need to record payments and more to organiser better", following the earlier
  "organiser can accept but pending payment then register payment, sent reminder, update payment, add extra".

Today an organizer on a phone loses the bottom bar as soon as they open the dashboard, and the
dashboard is one long page with six pill tabs and an outing picker. The only payment action is
accepting or refusing a proof the member uploaded. Cash handed over at the meeting point, a
BaridiMob transfer shown on a phone, a deposit, a partial payment: none of these can be written
down, so the organizer keeps a second list in WhatsApp or on paper. "Revenus" shows price x
participants, an estimate, not money received.

Success: an organizer runs an outing from the phone without a second list. They see who owes what,
note a payment in two taps, remind people who have not paid, fix a mistake, and add a supplement,
and the member's ticket follows: it opens at the door once the payment is confirmed.

## Goals

1. Organizers get their own bottom bar, which stays visible inside the dashboard:
   Tableau de bord · Sorties · Créer · Paiements · Messages.
2. The dashboard becomes four pages with real addresses: overview, outings, one outing, payments.
3. Organizers record payments (amount, method, optional note), including partial payments.
4. Organizers correct or cancel a recorded payment; the history keeps both.
5. Organizers remind unpaid members: one person, or every unpaid member of an outing at once,
   through an EventDZ notification, plus a prefilled WhatsApp message for one person.
6. Organizers add a supplement to one registration (label and amount), and remove it.
7. Every money figure on these pages is real money recorded in the database, never an estimate.
8. Members see what they paid, what is left and any supplement on their payment page.

## Non-goals (this round)

- Options picked by members when they register (my reading (b) of "add extra"); see "Add extra".
- Discounts or negative supplements.
- Online card payment.
- Refunds: the existing refund-request flow stays as it is.
- The participant side of the role-based views (Mes sorties page, participant bar without the
  Organiser button). That is the next piece and is untouched here.
- Offline ticket scanning and the full-screen scanner result (the "bullet-proof tickets" work).

## Anti-goals (a failure even if it works)

- A payment page that disagrees with the ticket check: if the page says "Payé", the scanner accepts.
- Money changed without a trace: no edit overwrites an amount in place.
- A member who loses a confirmed place because the organizer added a supplement.
- A way for a member, or another organizer, to record, correct or read someone else's payments.
- Reminders that turn into spam: a member never gets more than one manual reminder per
  registration every 12 hours.

## Constraints

- Next.js 15.5 App Router, Supabase, Tailwind 4; French copy; brand tokens from globals.css.
- Every write goes through a SECURITY DEFINER function that checks `auth.uid()` is the outing's
  organizer (or an admin), in the style of `review_payment`. Tables get RLS; members read only
  their own rows.
- The check-in rules stay in the database: `guard_ticket_token` needs `payment_status = 'confirmed'`
  for paid outings, so confirmation must be computed in the database, from the payments.
- Preview runs against the live database. The migration goes to live before the preview deploy,
  and only with the user's yes; production also needs the user's yes.
- Tests: PGlite DB tests for every function; import-free `src/lib` modules for the arithmetic.

## Approaches

### Where the pages live

- **A. Real pages under /dashboard (picked).** `/dashboard`, `/dashboard/outings`,
  `/dashboard/outings/[id]`, `/dashboard/payments`. The bottom bar marks the active item from the
  path, the phone's back button works between them, and notification links can open one outing.
  Costs a split of the 606-line dashboard page into components.
- B. Keep one page and point the bar at `?tab=`. Less code moves, but the page keeps growing, the bar
  (in the root layout) has to read search params, and "back" leaves the dashboard instead of going
  to the previous tab.
- C. Payment tools inside each outing only, no Paiements page. Smaller, but an organizer with three
  outings cannot see who owes what overall, which is what the bar item is for.

### How a payment is stored

- **Ledger (picked).** Each payment is one row in `payments`; the amount paid is their sum. Partial
  payments, history and corrections come for free, and the existing proof flow already writes rows.
- A single editable "montant payé" per participant. Simpler, but a typo erases the truth and there is
  no history to show the member or the organizer.

## Add extra

The user did not say which meaning of "add extra" they had in mind. **My call:** a supplement on one
registration, such as "Chambre individuelle, 2 000 DA" or "Location de sac de couchage, 800 DA".
It fits the payment flow they described (accept, record, remind, update, add extra), and it is small.
Options that members pick when they register (reading b) and extra seats on one registration
(reading c) are later work if that is what they meant.

## The design

### Bottom bar

- Organizers (`isOrganizer`) see: Tableau de bord `/dashboard` · Sorties `/dashboard/outings` ·
  Créer `/events/create` (the round + button) · Paiements `/dashboard/payments` · Messages `/messages`.
- Accueil, Explorer and Profil leave the organizer's bar; the logo opens Accueil and the avatar menu
  in the top bar already holds Profil. The avatar menu gains "Explorer les sorties".
- Participants and visitors keep today's bar.
- The bar shows on every /dashboard page for organizers, except `/dashboard/check-in` (the camera needs
  the whole screen). It still hides on login, register, setup-profile and /admin.
- Active item: the longest matching path, so `/dashboard/outings/123` lights Sorties, not Tableau de bord.
- Badges: Paiements shows the number of proofs waiting ("À vérifier"); Messages keeps its badge.

### Desktop

AppShell keeps the dark sidebar with links: Aperçu, Sorties, Paiements, Avis, Statistiques, and the
Créer button. On phones the pill tabs disappear from dashboard pages; Avis and Statistiques are
links at the bottom of the overview.

### Overview `/dashboard`

```
Tableau de bord
À faire
  3 demandes à accepter                 >   (one row per outing with requests)
  2 preuves à vérifier                  >   /dashboard/payments?filtre=a-verifier
  5 impayés · 21 000 DA                 >   /dashboard/payments?filtre=impayes
  1 brouillon à terminer                >
Prochaine sortie
  Bivouac au Tassili · Sam. 11 janv. · 06:00
  14 inscrits / 20 · 9 payés
  [Scanner les billets]  [Gérer]
Encaissé 86 000 DA        Reste à encaisser 21 000 DA
Avis · Statistiques
```

- "À faire" shows only rows with a count above zero; with nothing to do: "Rien à faire pour l'instant".
- Money scope, the same here and on Paiements under "Toutes": the organizer's outings that are
  published, full, closed or completed and have not ended, or ended less than 30 days ago.
  Encaissé = sum of confirmed payments in that scope. Reste à encaisser = sum of the rests of
  accepted registrations in that scope.
- An old link `/dashboard?event=<id>` opens `/dashboard/outings/<id>` (replace, not push).

### Outings `/dashboard/outings`

Three sections: À venir (published, not ended), Brouillons (draft, pending approval), Passées.
Each row: title, date, "14 inscrits", and when above zero "3 à accepter", "5 impayés". Tap opens
the outing page. Row actions keep what exists today: Modifier, Programmer à nouveau, Supprimer
(drafts only), Voir la page.

### One outing `/dashboard/outings/[id]`

- Header: title, date, status badge; actions Scanner (published only), Annonce, Exporter CSV,
  Modifier, Voir la page.
- Figures for paid outings: Encaissé, Reste, Payés N / M.
- Filters: Tous · À accepter · Impayés · Payés · Liste d'attente, with counts.
- "Relancer les impayés (N)" when N > 0 on a paid outing, N = unpaid accepted members not reminded
  in the last 12 hours.
- Each participant card keeps today's content (name opens the contact card, badges, check-in hint,
  message, emergency contact) and adds one balance line on paid outings:
  `Payé 5 000 DA sur 14 000 DA · reste 9 000 DA`, or `Payé` when nothing is left.
- Card actions, shown only when they apply: Accepter / Refuser, Vérifier la preuve, Encaisser,
  Relancer, Présent, and the card opens the payment sheet.

### Paiements `/dashboard/payments`

- Figures: Encaissé, Reste à encaisser, À vérifier.
- Same money scope as the overview. Outing filter (chips, "Toutes" first) and state filter: À vérifier · Impayés · Payés.
  `?filtre=a-verifier|impayes|payes` sets the state filter; default Impayés, or À vérifier when there are proofs.
- Rows: member name, outing title, balance line, last reminder ("Relancé il y a 3 h"), and the same
  Encaisser / Relancer / Vérifier la preuve actions. Tap opens the payment sheet.
- Free outings never appear here.

### Payment sheet (one registration)

```
Amine B. · Bivouac au Tassili
Prix 12 000 DA · Suppléments 2 000 DA · Total 14 000 DA
Payé 5 000 DA · Reste 9 000 DA
[Encaisser]  [Relancer]  [WhatsApp]
Paiements
  28 déc. · Espèces · 5 000 DA · « acompte »         Modifier · Annuler
  27 déc. · BaridiMob · 3 000 DA · Annulé
Suppléments
  Chambre individuelle · 2 000 DA                    Retirer
  [Ajouter un supplément]
```

- For a deposit outing the price line reads `Acompte 4 000 DA · Prix 12 000 DA`.
- **Encaisser** form: Montant (prefilled with the rest, digits only), Moyen (Espèces, BaridiMob, CCP,
  Virement; the outing's first accepted method preselected, else Espèces), Note (optional, 500 max).
  Button "Enregistrer". The amount must be above 0 and at most the rest; otherwise
  "Le montant dépasse le reste à payer (9 000 DA)".
- **Modifier** opens the same form filled in; saving cancels the old row and writes a new one, both
  stay in the list. **Annuler** asks "Annuler ce paiement de 5 000 DA ?" with an optional reason.
- **Relancer** sends the EventDZ reminder. **WhatsApp** opens `whatsappLink(phone)` with the text:
  `Bonjour {prénom}, petit rappel pour « {titre} » ({date}) : il reste {reste} DA à régler. {instructions de paiement} Merci !`
  (the instructions sentence only when the outing has some). WhatsApp is shown only when the
  member has a valid phone.
- **Ajouter un supplément**: Libellé (1 to 80 characters) and Montant (1 to 1 000 000 DA).
  **Retirer** is refused when it would leave the member having paid more than the new total:
  "Annulez d'abord un paiement : le membre a déjà payé plus que le nouveau total."

### Money rules (computed in the database, mirrored in `src/lib/payment-balance.ts`)

- `required` = `deposit_amount` for a deposit outing, else `price`. Free outings have no money.
- `price_total` = `price` (the full price, deposit outings included) + sum of active supplements.
- `paid` = sum of `payments.amount` with status `confirmed` for the registration.
- `rest` = `price_total` - `paid`, never shown below 0.
- After every money change, the registration is refreshed:
  - `amount_paid` = `paid`.
  - `paid >= required`: `payment_status` = `confirmed`; status `approved`, `payment_pending` or
    `paid` becomes `confirmed`.
  - `paid < required` and `payment_status` was `confirmed`: back to `proof_uploaded` when a proof is
    still waiting, else `pending`; status `confirmed` goes back to `approved`. `checked_in` stays.
- Supplements never change `required`, so adding one never takes a confirmed place away.
- Accepting a proof marks that payment confirmed, then refreshes. Refusing marks it rejected and
  sets `payment_status` = `rejected` unless the registration is still confirmed by other payments.
- A new proof from the member is for `required - paid` (today: the full amount). The member payment
  page shows that amount and, once confirmed, any rest: "Reste à régler sur place : 8 000 DA".

### Database (one migration)

- `payments` gains `note text`, `recorded_by uuid`, `voided_at timestamptz`, `voided_by uuid`,
  `void_reason text`, `replaces_payment_id uuid`. A cancelled payment gets status `rejected` and
  `voided_at`, so everything that counts confirmed payments ignores it. Its proof, if any, keeps its
  review record.
- The policy "Payments: organizer/admin update" is dropped: the app never updates `payments`
  directly (checked: only reads), and without it an amount can change only through the functions.
- New `registration_extras` (id, participant_id, event_id, user_id, label, amount, created_by,
  created_at, removed_at). RLS: the member reads their own, the organizer reads their outing's.
- New `payment_reminder_log` (id, participant_id, sent_by, sent_at). RLS: the organizer reads their
  outing's.
- Functions, each checking organizer or admin, each refusing free outings and registrations that
  are not accepted (approved, payment_pending, paid, confirmed, checked_in):
  - `record_payment(registration_id, amount, method, note)` returns the payment.
  - `correct_payment(payment_id, amount, method, note)` cancels and re-records; returns the new one.
  - `void_payment(payment_id, reason)`.
  - `add_registration_extra(registration_id, label, amount)`, `remove_registration_extra(extra_id)`.
  - `send_payment_reminder(registration_id)`: refuses when `rest = 0`, the outing is outside the
    money scope (status published, full, closed or completed, not ended more than 30 days ago), or
    a reminder for that registration went out in the last 12 hours.
  - `send_payment_reminders(event_id)` returns `{ sent, skipped }`.
  - `get_organizer_registrations(target_event uuid default null)`: for one outing or all of the
    caller's outings, every registration with the member's profile (as `get_event_participants`
    returns it), the outing's money fields, `extras_total` and `last_reminder_at`.
  - Replaced: `review_payment` (sum-based refresh) and `submit_payment_proof` (asks for the rest).
- Notifications to the member, all with `data = { event_id, payment: true }` so they open the payment page:
  - recorded: "Paiement enregistré" · "{montant} DA reçus pour « {titre} ». Reste : {reste} DA." or
    "… Votre place est confirmée."
  - corrected: "Paiement corrigé" · "L'organisateur a corrigé un paiement pour « {titre} ». Reste : {reste} DA."
  - cancelled: "Paiement annulé" · "L'organisateur a annulé un paiement de {montant} DA pour « {titre} »."
  - supplement: "Supplément ajouté" · "« {libellé} » : {montant} DA pour « {titre} »."
  - reminder: "Paiement à régler" · "L'organisateur vous rappelle « {titre} » : il reste {reste} DA à régler."
- Database errors map to French in one helper, like `checkInErrorMessage`:
  "Déjà relancé il y a moins de 12 h", "Le montant dépasse le reste à payer", "Sortie gratuite",
  "Ce participant n'est pas accepté", and a generic fallback.

### Links that change

- `notificationLink` with `manage: true` returns `/dashboard/outings/<id>`.
- The "Gérer" link on the outing page (`EventDetailClient`) points to `/dashboard/outings/<id>`.
- The scanner is linked from the overview and the outing page; `/dashboard/check-in` itself is unchanged.

## Left to the builder

- Component split and file names under `src/components/dashboard/`.
- Sheet versus modal for the payment sheet (use the existing Modal unless it fights the phone).
- Loading skeletons and empty states, using `EventListSkeleton` and `EmptyState`.
- Whether the Paiements badge counts come from `ActivityContext` or the pages' own fetch
  (the bar badge may be left out if it costs a second always-on query; say so if dropped).

## Checks before calling it done

- PGlite tests for every function: organizer only, free outing refused, partial stays pending,
  full confirms, cancel drops confirmation but keeps checked_in, correction keeps history,
  supplement never unconfirms, removal blocked when overpaid, 12-hour reminder limit, bulk counts,
  proof asks for the rest, `get_organizer_registrations` shows only the caller's outings.
- Unit tests for `payment-balance.ts`, the reminder text and the error messages.
- tsc, lint (8 baseline warnings), next build, the full test suite.
- Browser pass with the mock as organizer at 390 px and 1280 px: bar visible on all four pages and
  hidden on the scanner, record, correct, cancel, supplement, remind; screenshots to the user.
