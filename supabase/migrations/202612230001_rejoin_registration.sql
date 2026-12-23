BEGIN;

-- A member who cancelled can register again while the event is open. The
-- registration row is reused (one row per member and event), its status is
-- decided here exactly as for a first registration, and capacity is still
-- counted by guard_event_participation under the event row lock.

CREATE OR REPLACE FUNCTION public.guard_event_participation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  actor uuid := auth.uid();
  manager boolean;
  was_active boolean := false;
  now_active boolean;
BEGIN
  IF actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = actor AND NOT is_banned) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  manager := e.organizer_id = actor OR public.is_admin();
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id <> actor THEN RAISE EXCEPTION 'Cannot register another user'; END IF;
    IF e.organizer_id = actor THEN RAISE EXCEPTION 'Organizers cannot join their own event'; END IF;
    IF e.status <> 'published' OR NOT e.is_public OR e.end_date <= now() THEN
      RAISE EXCEPTION 'Event is not open for registration';
    END IF;
    NEW.status := CASE WHEN e.requires_approval THEN 'pending'::public.participant_status ELSE 'approved'::public.participant_status END;
    IF e.max_participants IS NOT NULL AND e.current_participants >= e.max_participants THEN
      IF e.waitlist_enabled THEN NEW.status := 'waitlisted'; ELSE RAISE EXCEPTION 'Event is full'; END IF;
    END IF;
    NEW.payment_status := CASE WHEN e.pricing_type = 'free' THEN NULL ELSE 'pending'::public.payment_status END;
    NEW.payment_method := CASE WHEN e.pricing_type = 'free' THEN 'free'::public.payment_method ELSE NULL END;
    NEW.amount_paid := 0;
    NEW.checked_in_at := NULL;
    IF e.requires_emergency_contact AND (
      nullif(trim(NEW.emergency_contact_name), '') IS NULL OR nullif(trim(NEW.emergency_contact_phone), '') IS NULL) THEN
      RAISE EXCEPTION 'Emergency contact required';
    END IF;
  ELSE
    IF NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Registration identity cannot change'; END IF;
    -- rejoin_event() marks the one registration it reopens for this transaction only.
    IF NOT manager AND pg_trigger_depth() = 1
      AND current_setting('eventdz.rejoin_registration', true) IS DISTINCT FROM OLD.id::text THEN
      IF actor <> OLD.user_id OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
        OR NEW.amount_paid IS DISTINCT FROM OLD.amount_paid
        OR NEW.checked_in_at IS DISTINCT FROM OLD.checked_in_at
        OR NOT COALESCE((
          (NEW.status = 'cancelled' AND NEW.payment_status IS NOT DISTINCT FROM OLD.payment_status)
          OR (NEW.status = OLD.status AND NEW.payment_status = 'proof_uploaded' AND EXISTS (
            SELECT 1 FROM public.payment_proofs pp JOIN public.payments pay ON pay.id = pp.payment_id
            WHERE pay.participant_id = OLD.id AND pay.user_id = actor AND pay.status = 'proof_uploaded'))), false) THEN
        RAISE EXCEPTION 'Only the organizer can approve attendance or confirm payment';
      END IF;
    END IF;
    IF NEW.status = 'checked_in' AND OLD.status NOT IN ('approved', 'paid', 'confirmed', 'checked_in') THEN
      RAISE EXCEPTION 'Only approved participants can check in';
    END IF;
    was_active := OLD.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in');
  END IF;
  now_active := NEW.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in');
  IF now_active AND NOT was_active AND e.max_participants IS NOT NULL AND e.current_participants >= e.max_participants THEN
    RAISE EXCEPTION 'Event is full';
  END IF;
  IF now_active IS DISTINCT FROM was_active THEN
    UPDATE public.events SET current_participants = greatest(0, current_participants + CASE WHEN now_active THEN 1 ELSE -1 END)
      WHERE id = e.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.rejoin_event(target_event uuid, contact_name text DEFAULT NULL,
  contact_phone text DEFAULT NULL, note text DEFAULT NULL)
RETURNS public.event_participants LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
  next_status public.participant_status;
BEGIN
  IF actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = actor AND NOT is_banned) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  SELECT * INTO e FROM public.events WHERE id = target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
  IF e.status <> 'published' OR NOT e.is_public OR e.end_date <= now() THEN
    RAISE EXCEPTION 'Event is not open for registration';
  END IF;
  SELECT * INTO ep FROM public.event_participants WHERE event_id = target_event AND user_id = actor FOR UPDATE;
  IF NOT FOUND OR ep.status <> 'cancelled' THEN RAISE EXCEPTION 'Only a cancelled registration can be renewed'; END IF;
  IF coalesce(ep.amount_paid, 0) > 0 OR EXISTS (
    SELECT 1 FROM public.refund_requests r WHERE r.participant_id = ep.id AND r.status = 'pending') THEN
    RAISE EXCEPTION 'A payment is still attached to this registration';
  END IF;
  IF e.requires_emergency_contact AND (nullif(trim(contact_name), '') IS NULL OR nullif(trim(contact_phone), '') IS NULL) THEN
    RAISE EXCEPTION 'Emergency contact required';
  END IF;
  next_status := CASE WHEN e.requires_approval THEN 'pending' ELSE 'approved' END;
  IF e.max_participants IS NOT NULL AND e.current_participants >= e.max_participants THEN
    IF e.waitlist_enabled THEN next_status := 'waitlisted'; ELSE RAISE EXCEPTION 'Event is full'; END IF;
  END IF;
  PERFORM set_config('eventdz.rejoin_registration', ep.id::text, true);
  UPDATE public.event_participants SET
    status = next_status,
    payment_status = CASE WHEN e.pricing_type = 'free' THEN NULL ELSE 'pending'::public.payment_status END,
    payment_method = CASE WHEN e.pricing_type = 'free' THEN 'free'::public.payment_method ELSE NULL END,
    amount_paid = 0,
    checked_in_at = NULL,
    notes = left(nullif(trim(note), ''), 500),
    emergency_contact_name = nullif(trim(contact_name), ''),
    emergency_contact_phone = nullif(trim(contact_phone), ''),
    updated_at = now()
  WHERE id = ep.id RETURNING * INTO ep;
  PERFORM set_config('eventdz.rejoin_registration', '', true);
  RETURN ep;
END;
$$;
REVOKE ALL ON FUNCTION public.rejoin_event(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rejoin_event(uuid, text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
