BEGIN;
ALTER TABLE public.event_participants
  ADD COLUMN IF NOT EXISTS companions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS roster_id uuid NOT NULL DEFAULT gen_random_uuid();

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
  IF TG_OP = 'INSERT' OR current_setting('eventdz.rejoin_registration', true) = OLD.id::text THEN
    NEW.roster_id := gen_random_uuid();
    IF coalesce(array_ndims(NEW.companions),1) <> 1 OR EXISTS (
      SELECT FROM unnest(NEW.companions) n WHERE n IS NULL OR n !~ '[^[:space:]]' OR length(n) > 80
    ) THEN RAISE EXCEPTION 'Invalid companion name'; END IF;
  ELSIF NEW.companions IS DISTINCT FROM OLD.companions OR NEW.roster_id IS DISTINCT FROM OLD.roster_id THEN
    RAISE EXCEPTION 'Registration group cannot change';
  END IF;
  manager := e.organizer_id = actor OR public.is_admin();
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id <> actor THEN RAISE EXCEPTION 'Cannot register another user'; END IF;
    IF e.organizer_id = actor THEN RAISE EXCEPTION 'Organizers cannot join their own event'; END IF;
    IF e.status <> 'published' OR NOT e.is_public OR e.end_date <= now() THEN
      RAISE EXCEPTION 'Event is not open for registration';
    END IF;
    NEW.status := CASE WHEN e.requires_approval THEN 'pending'::public.participant_status ELSE 'approved'::public.participant_status END;
    IF e.max_participants IS NOT NULL AND e.current_participants + cardinality(NEW.companions) >= e.max_participants THEN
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
  IF now_active AND NOT was_active AND e.max_participants IS NOT NULL AND e.current_participants + cardinality(NEW.companions) >= e.max_participants THEN
    RAISE EXCEPTION 'Event is full';
  END IF;
  IF now_active IS DISTINCT FROM was_active THEN
    UPDATE public.events SET current_participants = greatest(0, current_participants + (1 + cardinality(NEW.companions)) * CASE WHEN now_active THEN 1 ELSE -1 END)
      WHERE id = e.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.rejoin_event(uuid,text,text,text);
CREATE OR REPLACE FUNCTION public.rejoin_event(target_event uuid, contact_name text DEFAULT NULL,
  contact_phone text DEFAULT NULL, note text DEFAULT NULL, guests text[] DEFAULT '{}')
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
  IF e.max_participants IS NOT NULL AND e.current_participants + cardinality(guests) >= e.max_participants THEN
    IF e.waitlist_enabled THEN next_status := 'waitlisted'; ELSE RAISE EXCEPTION 'Event is full'; END IF;
  END IF;
  PERFORM set_config('eventdz.rejoin_registration', ep.id::text, true);
  UPDATE public.event_participants SET
    status = next_status, companions = guests,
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
REVOKE ALL ON FUNCTION public.rejoin_event(uuid, text, text, text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rejoin_event(uuid, text, text, text, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_deleted_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in') THEN
    UPDATE public.events SET current_participants = greatest(0, current_participants - 1 - cardinality(OLD.companions)) WHERE id = OLD.event_id;
  END IF;
  RETURN OLD;
END;
$$;
-- One live checklist per outing. A revision prevents stale devices undoing a reset.
CREATE TABLE IF NOT EXISTS public.roll_calls (
  event_id uuid PRIMARY KEY REFERENCES public.events ON DELETE CASCADE,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  present text[] NOT NULL DEFAULT '{}'
);
ALTER TABLE public.roll_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.roll_calls FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.roll_call(target_event uuid, expected uuid DEFAULT NULL,
  person text DEFAULT NULL, mark boolean DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.roll_calls;
  people jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_organizer_or_admin() OR NOT EXISTS (
    SELECT FROM public.events WHERE id = target_event AND (organizer_id = auth.uid() OR public.is_admin())
  ) THEN RAISE EXCEPTION 'Organizer required'; END IF;
  INSERT INTO public.roll_calls(event_id) VALUES (target_event) ON CONFLICT DO NOTHING;
  SELECT * INTO r FROM public.roll_calls WHERE event_id = target_event FOR UPDATE;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', ep.roster_id::text || ':' || g.pos, 'name', g.label,
    'withName', CASE WHEN g.pos > 1 THEN p.full_name END
  ) ORDER BY p.full_name, ep.id, g.pos), '[]') INTO people
  FROM public.event_participants ep JOIN public.profiles p ON p.user_id = ep.user_id
  CROSS JOIN LATERAL unnest(array_prepend(coalesce(p.full_name,'Participant'), ep.companions))
    WITH ORDINALITY g(label,pos)
  WHERE ep.event_id = target_event AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in');
  IF expected IS NOT NULL THEN
    IF r.revision <> expected THEN RAISE EXCEPTION 'Stale checklist'; END IF;
    IF person IS NULL THEN
      r.present := '{}';
    ELSIF mark IS NULL OR NOT people @> jsonb_build_array(jsonb_build_object('id',person)) THEN
      RAISE EXCEPTION 'Invalid person';
    ELSE
      r.present := array_remove(r.present, person);
      IF mark THEN r.present := array_append(r.present,person); END IF;
    END IF;
    UPDATE public.roll_calls SET present = r.present, revision = gen_random_uuid()
      WHERE event_id = target_event RETURNING * INTO r;
  END IF;
  RETURN jsonb_build_object('revision',r.revision,'present',r.present,'people',people);
END;
$$;
REVOKE ALL ON FUNCTION public.roll_call(uuid,uuid,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.roll_call(uuid,uuid,text,boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
