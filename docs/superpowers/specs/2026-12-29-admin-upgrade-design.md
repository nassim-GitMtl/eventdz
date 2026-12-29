# Admin upgrade — design

Approved by the owner on 2026-12-29 ("okay" to the proposal in chat).

## Why

Real organizers are about to start publishing. The admin area (`/admin`) has to be safe to use and quick to read: today one click cancels a published outing and tells every participant "L’organisateur a annulé cette sortie" even though the organizer didn't, refusing an outing tells no one, and most actions are bare icons.

## Goals

- A first screen, **À traiter**, listing what waits for the admin: outings to review, organizer requests, open reports, oldest first, each with its action.
- **Sorties**: a scannable list (title, organizer, date, wilaya, French status, participants), status filters including Annulées and Terminées, search over every outing (not only the latest 80).
- Opening an outing shows **everything the organizer filled in** before a decision.
- Every action has words, and the right people hear about it:
  - **Publier**: the organizer is notified.
  - **Refuser**: a reason is required and sent to the organizer.
  - **Annuler la sortie**: a confirmation states how many people will be told. Participants hear it was cancelled by the EventDZ team, with the reason. The organizer is told too.
  - **Mettre à la une / Retirer de la une**.
- **Signalements** show the outing title or member name, with direct actions (examine the outing, warn or ban the member, resolve, dismiss).
- **Activité** reads as sentences: who did what to which outing or member, with the reason.
- **Inviter** is hidden until sign-up emails work.
- Labeled tabs on phone, no emoji, French status and role labels, the site's ivory/terracotta tokens.

## Non-goals

- No new admin roles or permissions; `is_admin()` stays the gate.
- Membres, Organisateurs, Paramètres and Suivi technique keep their features and get the visual cleanup only (labels, no emoji, French roles). Member search stays as it is.
- No email sending.

## Anti-goals

- An admin action that changes an outing without telling the people it affects.
- A destructive action (cancel, refuse, ban) that happens in one click.

## Approaches considered

1. **Keep moderation in the browser** (today): the page updates `events` directly, then writes the log and the notifications in separate calls. Cheap, but a failure halfway leaves an outing changed with no log or no notice, and the cancellation wording comes from the participants trigger, which cannot tell an admin from the organizer.
2. **One database function for moderation** (chosen): `admin_review_event(target_event, decision, reason)` checks `is_admin()`, validates the move, updates the outing, writes `admin_actions` and notifies the organizer in one transaction. For a cancellation it sets a transaction-local note that the existing participants trigger reads to say "annulée par l’équipe EventDZ" with the reason. Same pattern as `review_organizer_access`. Needs one migration, applied live only with the owner's yes.
3. **A server route with the service key**: same guarantees, but adds a privileged server path and secret handling for what the database already enforces. Rejected.

## Rules

- `publish`: only from `pending_approval` → `published`. Organizer gets `event_approved`. The existing follower and wilaya alerts fire as today.
- `reject`: only from `pending_approval` → `archived`, `rejection_reason` stored. Reason required (trimmed, ≤ 1000 chars). Organizer gets `event_rejected` with the reason.
- `cancel`: only from `published` and before the outing has ended. Reason required. Participants in an active status get `event_cancelled` "Annulée par l’équipe EventDZ. Motif : …". Organizer gets `event_cancelled` with the reason. An organizer's own cancellation keeps today's wording.
- Every decision writes one `admin_actions` row (`approve_event`, `reject_event`, `cancel_event`) with the reason.
- Featuring keeps the existing `featureEvent` call and log.
- "Terminées" means the outing's end is past (status published, full, closed or completed). "À venir" means published and not ended.

## What's left to the builder

Component split, list paging size, debounce, exact copy beyond what is quoted here, the push category for `event_rejected`.
