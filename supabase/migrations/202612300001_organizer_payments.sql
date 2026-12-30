BEGIN;

-- Organizers write down payments themselves (cash at the meeting point, a transfer
-- shown on a phone, a deposit, part of the price). Each payment is one row in
-- public.payments; what a member has paid is the sum of the confirmed rows, and
-- confirmation is recomputed here after every change, so the ticket check
-- (guard_ticket_token, check_in_ticket) always agrees with the money.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS note text CHECK (char_length(note) <= 500),
  ADD COLUMN IF NOT EXISTS recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS void_reason text CHECK (char_length(void_reason) <= 200),
  ADD COLUMN IF NOT EXISTS replaces_payment_id uuid REFERENCES public.payments(id) ON DELETE SET NULL;

-- The app never updates payments directly; amounts change only through the functions below.
DROP POLICY IF EXISTS "Payments: organizer/admin update" ON public.payments;

CREATE TABLE IF NOT EXISTS public.registration_extras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.event_participants(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  amount numeric(10,2) NOT NULL CHECK (amount > 0 AND amount <= 1000000),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz
);
CREATE INDEX IF NOT EXISTS registration_extras_active ON public.registration_extras (participant_id) WHERE removed_at IS NULL;
ALTER TABLE public.registration_extras ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Extras: member, organizer or admin read" ON public.registration_extras;
CREATE POLICY "Extras: member, organizer or admin read" ON public.registration_extras FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = (SELECT auth.uid()))
  OR public.is_admin());
REVOKE ALL ON public.registration_extras FROM anon, authenticated;
GRANT SELECT ON public.registration_extras TO authenticated;
GRANT ALL ON public.registration_extras TO service_role;

CREATE TABLE IF NOT EXISTS public.payment_reminder_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.event_participants(id) ON DELETE CASCADE,
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_reminder_log_recent ON public.payment_reminder_log (participant_id, sent_at DESC);
ALTER TABLE public.payment_reminder_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Reminder log: organizer or admin read" ON public.payment_reminder_log;
CREATE POLICY "Reminder log: organizer or admin read" ON public.payment_reminder_log FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.event_participants ep JOIN public.events e ON e.id = ep.event_id
    WHERE ep.id = participant_id AND e.organizer_id = (SELECT auth.uid()))
  OR public.is_admin());
REVOKE ALL ON public.payment_reminder_log FROM anon, authenticated;
GRANT SELECT ON public.payment_reminder_log TO authenticated;
GRANT ALL ON public.payment_reminder_log TO service_role;

-- ---------------------------------------------------------------------------
-- Internal helpers (no grants: only the functions below call them).

CREATE OR REPLACE FUNCTION public.format_da(value numeric)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT replace(to_char(round(value), 'FM999,999,999,990'), ',', chr(8239)) || ' DA'
$$;
REVOKE ALL ON FUNCTION public.format_da(numeric) FROM PUBLIC, anon, authenticated;

-- What is left on the full price plus active supplements, never below 0.
CREATE OR REPLACE FUNCTION public.payment_rest(ep_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN e.pricing_type = 'free' THEN 0 ELSE greatest(0,
    coalesce(e.price, 0)
    + coalesce((SELECT sum(x.amount) FROM public.registration_extras x WHERE x.participant_id = ep.id AND x.removed_at IS NULL), 0)
    - coalesce((SELECT sum(p.amount) FROM public.payments p WHERE p.participant_id = ep.id AND p.status = 'confirmed'), 0)) END
  FROM public.event_participants ep JOIN public.events e ON e.id = ep.event_id
  WHERE ep.id = ep_id
$$;
REVOKE ALL ON FUNCTION public.payment_rest(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.in_payment_scope(e public.events)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT e.status IN ('published', 'full', 'closed', 'completed') AND e.end_date > now() - interval '30 days'
$$;
REVOKE ALL ON FUNCTION public.in_payment_scope(public.events) FROM PUBLIC, anon, authenticated;

-- The caller must organize the registration's paid outing (or be an admin), and
-- the member must be accepted. Locks the outing and the registration.
CREATE OR REPLACE FUNCTION public.assert_payment_manager(ep_id uuid)
RETURNS public.events LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
BEGIN
  SELECT * INTO ep FROM public.event_participants WHERE id = ep_id;
  IF FOUND THEN SELECT * INTO e FROM public.events WHERE id = ep.event_id FOR UPDATE; END IF;
  IF auth.uid() IS NULL OR e.id IS NULL OR NOT public.is_organizer_or_admin()
    OR NOT (e.organizer_id = auth.uid() OR public.is_admin()) THEN
    RAISE EXCEPTION 'Only the organizer can manage payments';
  END IF;
  IF e.pricing_type = 'free' THEN RAISE EXCEPTION 'Free outing'; END IF;
  SELECT * INTO ep FROM public.event_participants WHERE id = ep_id FOR UPDATE;
  IF ep.status NOT IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in') THEN
    RAISE EXCEPTION 'Registration not accepted';
  END IF;
  RETURN e;
END;
$$;
REVOKE ALL ON FUNCTION public.assert_payment_manager(uuid) FROM PUBLIC, anon, authenticated;

-- Recompute amount_paid and confirmation from the ledger. Supplements never
-- change what confirms a place (the deposit or the price), so adding one never
-- takes a place away; cancelling a payment can.
CREATE OR REPLACE FUNCTION public.refresh_registration_payment(ep_id uuid)
RETURNS public.event_participants LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  ep public.event_participants%ROWTYPE;
  e public.events%ROWTYPE;
  paid numeric;
  required numeric;
  waiting boolean;
BEGIN
  SELECT * INTO ep FROM public.event_participants WHERE id = ep_id FOR UPDATE;
  SELECT * INTO e FROM public.events WHERE id = ep.event_id;
  IF NOT FOUND OR e.pricing_type = 'free' THEN RETURN ep; END IF;
  paid := coalesce((SELECT sum(p.amount) FROM public.payments p WHERE p.participant_id = ep.id AND p.status = 'confirmed'), 0);
  required := CASE WHEN e.pricing_type = 'deposit' THEN coalesce(e.deposit_amount, 0) ELSE coalesce(e.price, 0) END;
  waiting := EXISTS (SELECT 1 FROM public.payments p WHERE p.participant_id = ep.id AND p.status = 'proof_uploaded');
  IF paid > 0 AND paid >= required THEN
    UPDATE public.event_participants r SET amount_paid = paid, payment_status = 'confirmed',
      status = CASE WHEN r.status IN ('approved', 'payment_pending', 'paid') THEN 'confirmed'::public.participant_status ELSE r.status END,
      updated_at = now()
      WHERE r.id = ep.id RETURNING * INTO ep;
  ELSE
    UPDATE public.event_participants r SET amount_paid = paid,
      payment_status = CASE
        WHEN r.payment_status = 'confirmed' AND waiting THEN 'proof_uploaded'::public.payment_status
        WHEN r.payment_status = 'confirmed' THEN 'pending'::public.payment_status
        WHEN r.payment_status = 'rejected' AND paid > 0 AND NOT waiting THEN 'pending'::public.payment_status
        ELSE r.payment_status END,
      status = CASE WHEN r.status = 'confirmed' THEN 'approved'::public.participant_status ELSE r.status END,
      updated_at = now()
      WHERE r.id = ep.id RETURNING * INTO ep;
  END IF;
  RETURN ep;
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_registration_payment(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_payment_member(member uuid, outing uuid, kind text, heading text, message text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (member, kind, heading, left(message, 400), jsonb_build_object('event_id', outing, 'payment', true))
$$;
REVOKE ALL ON FUNCTION public.notify_payment_member(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.rest_sentence(rest numeric)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN rest > 0 THEN 'Reste : ' || public.format_da(rest) || '.' ELSE 'Tout est réglé.' END
$$;
REVOKE ALL ON FUNCTION public.rest_sentence(numeric) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Organizer functions.

CREATE OR REPLACE FUNCTION public.record_payment(registration_id uuid, amount numeric, method public.payment_method, note text DEFAULT NULL)
RETURNS public.payments LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
  pay public.payments%ROWTYPE;
  was_confirmed boolean;
  rest numeric;
BEGIN
  e := public.assert_payment_manager(registration_id);
  IF NOT public.in_payment_scope(e) THEN RAISE EXCEPTION 'Outing closed for payments'; END IF;
  IF amount IS NULL OR amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF method IS NULL OR method NOT IN ('cash', 'baridimob', 'ccp', 'bank_transfer') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
  IF amount > public.payment_rest(registration_id) THEN RAISE EXCEPTION 'Amount exceeds the rest'; END IF;
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id;
  was_confirmed := ep.payment_status IS NOT DISTINCT FROM 'confirmed';
  INSERT INTO public.payments (participant_id, event_id, user_id, amount, currency, payment_method, status, note, recorded_by)
    VALUES (ep.id, e.id, ep.user_id, amount, coalesce(e.currency, 'DZD'), method, 'confirmed',
      nullif(left(btrim(note), 500), ''), auth.uid())
    RETURNING * INTO pay;
  ep := public.refresh_registration_payment(ep.id);
  rest := public.payment_rest(ep.id);
  PERFORM public.notify_payment_member(ep.user_id, e.id, 'payment_recorded', 'Paiement enregistré',
    public.format_da(amount) || ' reçus pour « ' || e.title || ' ». ' ||
    CASE WHEN NOT was_confirmed AND ep.payment_status = 'confirmed'
      THEN 'Votre place est confirmée.' || CASE WHEN rest > 0 THEN ' ' || public.rest_sentence(rest) ELSE '' END
      ELSE public.rest_sentence(rest) END);
  RETURN pay;
END;
$$;
REVOKE ALL ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, text) TO authenticated;

-- A confirmed payment, locked, after checking the caller manages it.
CREATE OR REPLACE FUNCTION public.managed_payment(target uuid)
RETURNS public.payments LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE pay public.payments%ROWTYPE;
BEGIN
  SELECT * INTO pay FROM public.payments p WHERE p.id = target;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  PERFORM public.assert_payment_manager(pay.participant_id);
  SELECT * INTO pay FROM public.payments p WHERE p.id = target FOR UPDATE;
  IF pay.voided_at IS NOT NULL THEN RAISE EXCEPTION 'Payment already cancelled'; END IF;
  IF pay.status <> 'confirmed' THEN RAISE EXCEPTION 'Payment not found'; END IF;
  RETURN pay;
END;
$$;
REVOKE ALL ON FUNCTION public.managed_payment(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.correct_payment(payment_id uuid, amount numeric, method public.payment_method, note text DEFAULT NULL)
RETURNS public.payments LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  prior public.payments%ROWTYPE;
  pay public.payments%ROWTYPE;
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
BEGIN
  prior := public.managed_payment(payment_id);
  SELECT * INTO e FROM public.events WHERE id = prior.event_id;
  IF NOT public.in_payment_scope(e) THEN RAISE EXCEPTION 'Outing closed for payments'; END IF;
  IF amount IS NULL OR amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  IF method IS NULL OR method NOT IN ('cash', 'baridimob', 'ccp', 'bank_transfer') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
  IF amount > public.payment_rest(prior.participant_id) + prior.amount THEN RAISE EXCEPTION 'Amount exceeds the rest'; END IF;
  UPDATE public.payments p SET status = 'rejected', voided_at = now(), voided_by = auth.uid(),
    void_reason = 'Corrigé', updated_at = now() WHERE p.id = prior.id;
  INSERT INTO public.payments (participant_id, event_id, user_id, amount, currency, payment_method, status, note, recorded_by, replaces_payment_id)
    VALUES (prior.participant_id, prior.event_id, prior.user_id, amount, prior.currency, method, 'confirmed',
      nullif(left(btrim(note), 500), ''), auth.uid(), prior.id)
    RETURNING * INTO pay;
  ep := public.refresh_registration_payment(prior.participant_id);
  PERFORM public.notify_payment_member(ep.user_id, e.id, 'payment_corrected', 'Paiement corrigé',
    'L’organisateur a corrigé un paiement pour « ' || e.title || ' ». ' || public.rest_sentence(public.payment_rest(ep.id)));
  RETURN pay;
END;
$$;
REVOKE ALL ON FUNCTION public.correct_payment(uuid, numeric, public.payment_method, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.correct_payment(uuid, numeric, public.payment_method, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.void_payment(payment_id uuid, reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  prior public.payments%ROWTYPE;
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
BEGIN
  prior := public.managed_payment(payment_id);
  SELECT * INTO e FROM public.events WHERE id = prior.event_id;
  UPDATE public.payments p SET status = 'rejected', voided_at = now(), voided_by = auth.uid(),
    void_reason = nullif(left(btrim(reason), 200), ''), updated_at = now() WHERE p.id = prior.id;
  ep := public.refresh_registration_payment(prior.participant_id);
  PERFORM public.notify_payment_member(ep.user_id, e.id, 'payment_voided', 'Paiement annulé',
    'L’organisateur a annulé un paiement de ' || public.format_da(prior.amount) || ' pour « ' || e.title || ' ».');
END;
$$;
REVOKE ALL ON FUNCTION public.void_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.void_payment(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.add_registration_extra(registration_id uuid, label text, amount numeric)
RETURNS public.registration_extras LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
  extra public.registration_extras%ROWTYPE;
  clean text := btrim(label);
BEGIN
  e := public.assert_payment_manager(registration_id);
  IF clean IS NULL OR char_length(clean) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Invalid label'; END IF;
  IF amount IS NULL OR amount <= 0 OR amount > 1000000 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id;
  INSERT INTO public.registration_extras (participant_id, event_id, user_id, label, amount, created_by)
    VALUES (ep.id, e.id, ep.user_id, clean, amount, auth.uid()) RETURNING * INTO extra;
  PERFORM public.notify_payment_member(ep.user_id, e.id, 'payment_extra', 'Supplément ajouté',
    '« ' || clean || ' » : ' || public.format_da(amount) || ' pour « ' || e.title || ' ».');
  RETURN extra;
END;
$$;
REVOKE ALL ON FUNCTION public.add_registration_extra(uuid, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_registration_extra(uuid, text, numeric) TO authenticated;

CREATE OR REPLACE FUNCTION public.remove_registration_extra(extra_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE extra public.registration_extras%ROWTYPE;
BEGIN
  SELECT * INTO extra FROM public.registration_extras x WHERE x.id = extra_id AND x.removed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Extra not found'; END IF;
  PERFORM public.assert_payment_manager(extra.participant_id);
  SELECT * INTO extra FROM public.registration_extras x WHERE x.id = extra_id AND x.removed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Extra not found'; END IF;
  -- Removing it must not leave the member having paid more than the new total.
  IF public.payment_rest(extra.participant_id) < extra.amount THEN RAISE EXCEPTION 'Extra already paid'; END IF;
  UPDATE public.registration_extras x SET removed_at = now() WHERE x.id = extra.id;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_registration_extra(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_registration_extra(uuid) TO authenticated;

-- One reminder: logs it and notifies the member. Callers check who may send it.
CREATE OR REPLACE FUNCTION public.deliver_payment_reminder(ep public.event_participants, e public.events, rest numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.payment_reminder_log (participant_id, sent_by) VALUES (ep.id, auth.uid());
  PERFORM public.notify_payment_member(ep.user_id, e.id, 'payment_reminder', 'Paiement à régler',
    'L’organisateur vous rappelle « ' || e.title || ' » : il reste ' || public.format_da(rest) || ' à régler.');
END;
$$;
REVOKE ALL ON FUNCTION public.deliver_payment_reminder(public.event_participants, public.events, numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reminded_recently(ep_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.payment_reminder_log l WHERE l.participant_id = ep_id AND l.sent_at > now() - interval '12 hours')
$$;
REVOKE ALL ON FUNCTION public.reminded_recently(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.send_payment_reminder(registration_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
  rest numeric;
BEGIN
  e := public.assert_payment_manager(registration_id);
  IF NOT public.in_payment_scope(e) THEN RAISE EXCEPTION 'Outing closed for payments'; END IF;
  rest := public.payment_rest(registration_id);
  IF rest <= 0 THEN RAISE EXCEPTION 'Nothing left to pay'; END IF;
  IF public.reminded_recently(registration_id) THEN RAISE EXCEPTION 'Reminder already sent recently'; END IF;
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id;
  PERFORM public.deliver_payment_reminder(ep, e, rest);
END;
$$;
REVOKE ALL ON FUNCTION public.send_payment_reminder(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_payment_reminder(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.send_payment_reminders(target_event uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  ep public.event_participants%ROWTYPE;
  rest numeric;
  sent integer := 0;
  skipped integer := 0;
BEGIN
  SELECT * INTO e FROM public.events WHERE id = target_event FOR UPDATE;
  IF auth.uid() IS NULL OR NOT FOUND OR NOT public.is_organizer_or_admin()
    OR NOT (e.organizer_id = auth.uid() OR public.is_admin()) THEN
    RAISE EXCEPTION 'Only the organizer can manage payments';
  END IF;
  IF e.pricing_type = 'free' THEN RAISE EXCEPTION 'Free outing'; END IF;
  IF NOT public.in_payment_scope(e) THEN RAISE EXCEPTION 'Outing closed for payments'; END IF;
  FOR ep IN SELECT * FROM public.event_participants r WHERE r.event_id = e.id
      AND r.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in') ORDER BY r.created_at LOOP
    rest := public.payment_rest(ep.id);
    CONTINUE WHEN rest <= 0;
    IF public.reminded_recently(ep.id) THEN skipped := skipped + 1; CONTINUE; END IF;
    PERFORM public.deliver_payment_reminder(ep, e, rest);
    sent := sent + 1;
  END LOOP;
  RETURN jsonb_build_object('sent', sent, 'skipped', skipped);
END;
$$;
REVOKE ALL ON FUNCTION public.send_payment_reminders(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_payment_reminders(uuid) TO authenticated;

-- Every registration of one outing, or of all the caller's outings, with what the
-- payment pages need. The profile keys match get_event_participants.
CREATE OR REPLACE FUNCTION public.get_organizer_registrations(target_event uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_organizer_or_admin() OR (target_event IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.events WHERE id = target_event AND (organizer_id = auth.uid() OR public.is_admin()))) THEN
    RAISE EXCEPTION 'Only the organizer can manage payments';
  END IF;
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(ep) || jsonb_build_object(
      'profile', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'username', p.username,
        'avatar_url', p.avatar_url, 'phone', p.phone, 'email', p.email,
        'instagram', p.instagram, 'facebook', p.facebook),
      'event', jsonb_build_object('id', e.id, 'title', e.title, 'start_date', e.start_date, 'end_date', e.end_date,
        'status', e.status, 'pricing_type', e.pricing_type, 'price', e.price, 'deposit_amount', e.deposit_amount,
        'payment_methods', e.payment_methods, 'payment_instructions', e.payment_instructions,
        'payment_deadline_hours', e.payment_deadline_hours, 'max_participants', e.max_participants,
        'current_participants', e.current_participants),
      'extras_total', coalesce((SELECT sum(x.amount) FROM public.registration_extras x WHERE x.participant_id = ep.id AND x.removed_at IS NULL), 0),
      'last_reminder_at', (SELECT max(l.sent_at) FROM public.payment_reminder_log l WHERE l.participant_id = ep.id))
    ORDER BY e.start_date, ep.created_at DESC)
    FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    JOIN public.profiles p ON p.user_id = ep.user_id
    WHERE CASE WHEN target_event IS NULL THEN e.organizer_id = auth.uid() ELSE e.id = target_event END), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.get_organizer_registrations(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_organizer_registrations(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- The member's proof is for what is left to confirm the place.

CREATE OR REPLACE FUNCTION public.submit_payment_proof(participant_id uuid, object_path text, proof_notes text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  ep public.event_participants%ROWTYPE;
  e public.events%ROWTYPE;
  payment_id uuid;
  due numeric;
BEGIN
  SELECT * INTO ep FROM public.event_participants r WHERE r.id = submit_payment_proof.participant_id AND r.user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found'; END IF;
  SELECT * INTO e FROM public.events WHERE id = ep.event_id FOR UPDATE;
  SELECT * INTO ep FROM public.event_participants r WHERE r.id = submit_payment_proof.participant_id FOR UPDATE;
  IF ep.status NOT IN ('approved', 'payment_pending', 'paid', 'confirmed')
    OR ep.payment_status IN ('proof_uploaded', 'confirmed') OR e.pricing_type = 'free' THEN
    RAISE EXCEPTION 'Payment proof cannot be submitted for this registration';
  END IF;
  IF object_path NOT LIKE auth.uid()::text || '/' || e.id::text || '/%'
    OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'payment-proofs' AND name = object_path) THEN
    RAISE EXCEPTION 'Payment proof file is missing';
  END IF;
  due := CASE WHEN e.pricing_type = 'deposit' THEN e.deposit_amount ELSE e.price END
    - coalesce((SELECT sum(p.amount) FROM public.payments p WHERE p.participant_id = ep.id AND p.status = 'confirmed'), 0);
  IF due IS NULL OR due <= 0 THEN RAISE EXCEPTION 'Invalid payment amount'; END IF;
  INSERT INTO public.payments (participant_id, event_id, user_id, amount, currency, payment_method, status)
    VALUES (ep.id, e.id, ep.user_id, due, e.currency,
      COALESCE(ep.payment_method, (SELECT m FROM unnest(e.payment_methods) m WHERE m IN ('baridimob', 'ccp', 'bank_transfer') LIMIT 1)),
      'proof_uploaded') RETURNING id INTO payment_id;
  INSERT INTO public.payment_proofs (payment_id, user_id, file_url, notes)
    VALUES (payment_id, ep.user_id, object_path, left(proof_notes, 2000));
  UPDATE public.event_participants r SET payment_status = 'proof_uploaded' WHERE r.id = ep.id;
  RETURN payment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_payment_proof(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(uuid, text, text) TO authenticated;

-- Accepting a proof confirms that payment; the place is confirmed by the sum.
CREATE OR REPLACE FUNCTION public.review_payment(registration_id uuid, accepted boolean)
RETURNS public.event_participants LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  ep public.event_participants%ROWTYPE;
  e public.events%ROWTYPE;
  pay public.payments%ROWTYPE;
BEGIN
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id;
  SELECT * INTO e FROM public.events WHERE id = ep.event_id FOR UPDATE;
  IF auth.uid() IS NULL OR NOT (e.organizer_id = auth.uid() OR public.is_admin()) THEN
    RAISE EXCEPTION 'Only the organizer can review payments';
  END IF;
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id FOR UPDATE;
  IF ep.payment_status <> 'proof_uploaded' OR ep.status NOT IN ('approved', 'payment_pending', 'paid', 'confirmed') THEN
    RAISE EXCEPTION 'No payment proof awaiting review';
  END IF;
  SELECT * INTO pay FROM public.payments p WHERE p.participant_id = ep.id AND p.status = 'proof_uploaded'
    ORDER BY p.created_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  UPDATE public.payments p SET status = CASE WHEN accepted THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,
    updated_at = now() WHERE p.id = pay.id;
  UPDATE public.payment_proofs pp SET status = CASE WHEN accepted THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,
    reviewed_by = auth.uid(), reviewed_at = now() WHERE pp.payment_id = pay.id;
  ep := public.refresh_registration_payment(ep.id);
  IF accepted AND ep.payment_status <> 'confirmed' THEN
    UPDATE public.event_participants r SET payment_status = 'pending' WHERE r.id = ep.id RETURNING * INTO ep;
  ELSIF NOT accepted AND ep.payment_status IS DISTINCT FROM 'confirmed' THEN
    UPDATE public.event_participants r SET payment_status = 'rejected' WHERE r.id = ep.id RETURNING * INTO ep;
  END IF;
  INSERT INTO public.notifications (user_id, type, title, body, data) VALUES (
    ep.user_id, CASE WHEN accepted THEN 'payment_confirmed' ELSE 'payment_rejected' END,
    CASE WHEN accepted THEN 'Paiement confirmé' ELSE 'Preuve refusée' END,
    CASE WHEN accepted THEN 'Votre paiement a été validé.' ELSE 'Veuillez vérifier votre paiement et envoyer une nouvelle preuve.' END,
    jsonb_build_object('event_id', e.id));
  RETURN ep;
END;
$$;
REVOKE ALL ON FUNCTION public.review_payment(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_payment(uuid, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
