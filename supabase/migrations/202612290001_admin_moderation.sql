-- Admin moderation in one step: publish, refuse or cancel an outing, write
-- the admin log and tell the organizer in the same transaction. An admin
-- cancellation tells participants it came from the EventDZ team, with the
-- reason; an organizer's own cancellation keeps its wording.
BEGIN;

-- ── Changes to a published event ────────────────────────────────────────
-- Same as 202612270001, except the cancellation line: when
-- admin_review_event cancels, it leaves its reason in a transaction-local
-- setting read here.
CREATE OR REPLACE FUNCTION public.notify_participants_on_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  changes text[] := '{}';
  place text;
  heading text;
  kind text := 'event_updated';
  admin_note text := nullif(current_setting('eventdz.admin_cancel_reason', true), '');
BEGIN
  IF OLD.status <> 'published' THEN RETURN NEW; END IF;
  IF NEW.status = 'cancelled' THEN
    kind := 'event_cancelled';
    heading := 'Sortie annulée : ' || NEW.title;
    changes := CASE WHEN admin_note IS NOT NULL
      THEN ARRAY['Annulée par l’équipe EventDZ. Motif : ' || admin_note]
      ELSE ARRAY['L’organisateur a annulé cette sortie.'] END;
  ELSIF NEW.status = 'published' THEN
    IF NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date THEN
      changes := changes || ('Nouvel horaire : ' || to_char(NEW.start_date AT TIME ZONE 'Africa/Algiers', 'DD/MM à HH24:MI')
        || ' – ' || to_char(NEW.end_date AT TIME ZONE 'Africa/Algiers', 'HH24:MI'));
    END IF;
    IF NEW.meeting_point IS DISTINCT FROM OLD.meeting_point OR NEW.address IS DISTINCT FROM OLD.address
      OR NEW.wilaya_id IS DISTINCT FROM OLD.wilaya_id OR NEW.city_id IS DISTINCT FROM OLD.city_id
      OR NEW.maps_link IS DISTINCT FROM OLD.maps_link THEN
      place := coalesce(nullif(trim(NEW.meeting_point), ''), nullif(trim(NEW.address), ''),
        (SELECT w.name_fr FROM public.wilayas w WHERE w.id = NEW.wilaya_id), 'voir la sortie');
      changes := changes || ('Nouveau point de rendez-vous : ' || place);
    END IF;
    IF NEW.is_online IS DISTINCT FROM OLD.is_online OR NEW.online_link IS DISTINCT FROM OLD.online_link THEN
      changes := changes || CASE WHEN NEW.is_online THEN 'Nouveau lien de connexion, à retrouver sur la page de la sortie'
        ELSE 'La sortie se déroule désormais en présentiel' END;
    END IF;
    heading := 'Changement : ' || NEW.title;
  END IF;
  IF coalesce(array_length(changes, 1), 0) = 0 THEN RETURN NEW; END IF;
  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT ep.user_id, kind, left(heading, 140), left(array_to_string(changes, ' · '), 300),
      jsonb_build_object('event_id', NEW.id)
    FROM public.event_participants ep
    WHERE ep.event_id = NEW.id AND ep.user_id <> NEW.organizer_id
      AND ep.status IN ('pending', 'waitlisted', 'approved', 'payment_pending', 'paid', 'confirmed', 'checked_in');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_participants_on_change() FROM PUBLIC;

-- ── Publish, refuse or cancel ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_review_event(target_event uuid, decision text, reason text DEFAULT '')
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  outing public.events%ROWTYPE;
  note text := btrim(coalesce(reason, ''));
  next_status text;
  action text;
  notice_type text;
  notice_title text;
  notice_body text;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF char_length(note) > 1000 THEN RAISE EXCEPTION 'Moderation reason is too long'; END IF;
  SELECT * INTO outing FROM public.events WHERE id = target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;

  IF decision = 'publish' THEN
    IF outing.status <> 'pending_approval' THEN RAISE EXCEPTION 'This event is not under review'; END IF;
    next_status := 'published';
    action := 'approve_event';
    notice_type := 'event_approved';
    notice_title := 'Sortie publiée';
    notice_body := '« ' || outing.title || ' » est maintenant visible sur EventDZ.';
  ELSIF decision = 'reject' THEN
    IF outing.status <> 'pending_approval' THEN RAISE EXCEPTION 'This event is not under review'; END IF;
    IF note = '' THEN RAISE EXCEPTION 'A reason is required'; END IF;
    next_status := 'archived';
    action := 'reject_event';
    notice_type := 'event_rejected';
    notice_title := 'Sortie non publiée';
    notice_body := '« ' || outing.title || ' » n’a pas été publiée. Motif : ' || note;
  ELSIF decision = 'cancel' THEN
    IF note = '' THEN RAISE EXCEPTION 'A reason is required'; END IF;
    IF outing.status <> 'published' THEN RAISE EXCEPTION 'Only published events can be cancelled'; END IF;
    IF outing.end_date < now() THEN RAISE EXCEPTION 'This event has already ended'; END IF;
    next_status := 'cancelled';
    action := 'cancel_event';
    notice_type := 'event_cancelled';
    notice_title := 'Sortie annulée : ' || outing.title;
    notice_body := 'Annulée par l’équipe EventDZ. Motif : ' || note;
    -- Read by notify_participants_on_change for this transaction only.
    PERFORM set_config('eventdz.admin_cancel_reason', note, true);
  ELSE
    RAISE EXCEPTION 'Unknown decision';
  END IF;

  UPDATE public.events SET status = next_status::public.event_status,
    rejection_reason = CASE WHEN decision = 'reject' THEN note ELSE rejection_reason END,
    updated_at = now()
    WHERE id = target_event;
  IF decision = 'cancel' THEN PERFORM set_config('eventdz.admin_cancel_reason', '', true); END IF;

  INSERT INTO public.notifications (user_id, type, title, body, data)
    VALUES (outing.organizer_id, notice_type, left(notice_title, 140), left(notice_body, 300),
      jsonb_build_object('event_id', outing.id));
  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, reason, metadata)
    VALUES (auth.uid(), action, 'event', outing.id::text, nullif(note, ''),
      jsonb_build_object('title', outing.title, 'from_status', outing.status));
  RETURN next_status;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_review_event(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_review_event(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
