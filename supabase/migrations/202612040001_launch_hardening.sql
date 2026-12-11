-- Apply after schema.sql and policies.sql. This migration is transactional and repeatable.
BEGIN;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS rejection_reason text;

CREATE OR REPLACE FUNCTION public.increment_event_views(event_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.events SET views_count = views_count + 1 WHERE id = event_id AND status = 'published' AND is_public;
$$;
CREATE OR REPLACE FUNCTION public.increment_event_saves(event_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.events SET saves_count = (SELECT count(*) FROM public.saved_events s WHERE s.event_id = events.id)
    WHERE id = event_id AND auth.uid() IS NOT NULL;
$$;
CREATE OR REPLACE FUNCTION public.decrement_event_saves(event_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.events SET saves_count = (SELECT count(*) FROM public.saved_events s WHERE s.event_id = events.id)
    WHERE id = event_id AND auth.uid() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin' AND NOT is_banned);
$$;

CREATE OR REPLACE FUNCTION public.is_organizer_or_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid()
    AND role IN ('organizer', 'verified_organizer', 'admin') AND NOT is_banned);
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.role NOT IN ('user', 'organizer') OR NEW.is_verified OR NEW.is_banned THEN
      RAISE EXCEPTION 'Privileged profile fields require an administrator';
    END IF;
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.id IS DISTINCT FROM OLD.id
      OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
      OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
      OR (NEW.role IS DISTINCT FROM OLD.role AND NOT (OLD.role = 'user' AND NEW.role = 'organizer')) THEN
      RAISE EXCEPTION 'Privileged profile fields require an administrator';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_profile_privileges ON public.profiles;
CREATE TRIGGER guard_profile_privileges BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privileges();

CREATE OR REPLACE FUNCTION public.guard_organizer_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_verified OR NEW.verification_status <> 'pending' OR NEW.plan <> 'free'
      OR NEW.average_rating <> 0 OR NEW.total_reviews <> 0 OR NEW.total_events <> 0
      OR NEW.commission_rate <> 5 OR NEW.badge_text IS NOT NULL THEN
      RAISE EXCEPTION 'Organizer verification and statistics are managed by the platform';
    END IF;
  ELSIF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.id IS DISTINCT FROM OLD.id
    OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
    OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
    OR NEW.plan IS DISTINCT FROM OLD.plan OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
    OR NEW.badge_text IS DISTINCT FROM OLD.badge_text
    OR (pg_trigger_depth() = 1 AND (
      NEW.average_rating IS DISTINCT FROM OLD.average_rating
      OR NEW.total_reviews IS DISTINCT FROM OLD.total_reviews
      OR NEW.total_events IS DISTINCT FROM OLD.total_events)) THEN
    RAISE EXCEPTION 'Organizer verification and statistics are managed by the platform';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_organizer_privileges ON public.organizer_profiles;
CREATE TRIGGER guard_organizer_privileges BEFORE INSERT OR UPDATE ON public.organizer_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_organizer_privileges();

-- These owner-executed views deliberately expose only public fields. Base rows remain private.
CREATE OR REPLACE VIEW public.public_profiles AS
  SELECT id, user_id, full_name, username, avatar_url, bio, wilaya_id,
    languages, interests, role, is_verified, created_at
  FROM public.profiles WHERE NOT is_banned;
CREATE OR REPLACE VIEW public.public_organizer_profiles AS
  SELECT user_id, organization_name, description, website, facebook, instagram,
    is_verified, average_rating, total_events, total_reviews, badge_text
  FROM public.organizer_profiles
  WHERE EXISTS (SELECT 1 FROM public.profiles p
    WHERE p.user_id = organizer_profiles.user_id AND NOT p.is_banned);
GRANT SELECT ON public.public_profiles, public.public_organizer_profiles TO anon, authenticated;

DROP POLICY IF EXISTS "Profiles: public read" ON public.profiles;
DROP POLICY IF EXISTS "Profiles: private read" ON public.profiles;
CREATE POLICY "Profiles: private read" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "OrganizerProfiles: public read" ON public.organizer_profiles;
DROP POLICY IF EXISTS "OrganizerProfiles: own upsert" ON public.organizer_profiles;
DROP POLICY IF EXISTS "OrganizerProfiles: own insert" ON public.organizer_profiles;
CREATE POLICY "OrganizerProfiles: own insert" ON public.organizer_profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "OrganizerProfiles: own update" ON public.organizer_profiles;
CREATE POLICY "OrganizerProfiles: own update" ON public.organizer_profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "OrganizerProfiles: private read" ON public.organizer_profiles;
CREATE POLICY "OrganizerProfiles: private read" ON public.organizer_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE OR REPLACE FUNCTION public.get_event_participants(target_event uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_organizer_or_admin() OR NOT EXISTS (
    SELECT 1 FROM public.events WHERE id = target_event AND (organizer_id = auth.uid() OR public.is_admin())) THEN
    RAISE EXCEPTION 'Only the organizer can view participants';
  END IF;
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(ep) || jsonb_build_object('profile',
    jsonb_build_object('id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'phone', p.phone, 'email', p.email)) ORDER BY ep.created_at DESC)
    FROM public.event_participants ep JOIN public.profiles p ON p.user_id = ep.user_id
    WHERE ep.event_id = target_event), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.get_event_participants(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_participants(uuid) TO authenticated;

DROP POLICY IF EXISTS "Events: public read" ON public.events;
CREATE POLICY "Events: public read" ON public.events FOR SELECT USING (
  (status = 'published' AND is_public) OR organizer_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "EventImages: public read" ON public.event_images;
CREATE POLICY "EventImages: public read" ON public.event_images FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id));
DROP POLICY IF EXISTS "AgendaItems: public read" ON public.event_agenda_items;
CREATE POLICY "AgendaItems: public read" ON public.event_agenda_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id));

CREATE OR REPLACE FUNCTION public.guard_event_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('draft', 'pending_approval') OR NEW.is_featured OR NEW.is_sponsored
      OR NEW.is_recommended OR NEW.current_participants <> 0 THEN
      RAISE EXCEPTION 'Publication and promotion require administrator approval';
    END IF;
  ELSE
    IF NEW.organizer_id IS DISTINCT FROM OLD.organizer_id OR NEW.id IS DISTINCT FROM OLD.id
      OR NEW.is_featured IS DISTINCT FROM OLD.is_featured
      OR NEW.is_sponsored IS DISTINCT FROM OLD.is_sponsored
      OR NEW.is_recommended IS DISTINCT FROM OLD.is_recommended
      OR (NEW.status = 'published' AND OLD.status <> 'published')
      OR (pg_trigger_depth() = 1 AND NEW.current_participants IS DISTINCT FROM OLD.current_participants) THEN
      RAISE EXCEPTION 'Publication, promotion and attendance are managed by the platform';
    END IF;
    IF pg_trigger_depth() = 1 AND NEW.max_participants IS NOT NULL
      AND NEW.max_participants < OLD.current_participants THEN
      RAISE EXCEPTION 'Capacity cannot be lower than the registered participant count';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_event_moderation ON public.events;
UPDATE public.events e SET current_participants = (
  SELECT count(*) FROM public.event_participants ep WHERE ep.event_id = e.id
    AND ep.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in'));
CREATE TRIGGER guard_event_moderation BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.guard_event_moderation();

-- Every insert/status transition locks the same event row before checking its capacity.
-- This also covers organizer approvals and cancellations, rather than only the join button.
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
    IF NOT manager AND pg_trigger_depth() = 1 THEN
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
DROP TRIGGER IF EXISTS guard_event_participation ON public.event_participants;
CREATE TRIGGER guard_event_participation BEFORE INSERT OR UPDATE ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.guard_event_participation();

CREATE OR REPLACE FUNCTION public.release_deleted_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in') THEN
    UPDATE public.events SET current_participants = greatest(0, current_participants - 1) WHERE id = OLD.event_id;
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS release_deleted_registration ON public.event_participants;
CREATE TRIGGER release_deleted_registration AFTER DELETE ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.release_deleted_registration();

-- File paths are private object keys, not public URLs. All database writes commit together.
CREATE OR REPLACE FUNCTION public.submit_payment_proof(participant_id uuid, object_path text, proof_notes text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  ep public.event_participants%ROWTYPE;
  e public.events%ROWTYPE;
  payment_id uuid;
  due numeric;
BEGIN
  SELECT * INTO ep FROM public.event_participants WHERE id = participant_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found'; END IF;
  SELECT * INTO e FROM public.events WHERE id = ep.event_id FOR UPDATE;
  SELECT * INTO ep FROM public.event_participants WHERE id = participant_id FOR UPDATE;
  IF ep.status NOT IN ('approved', 'payment_pending', 'paid', 'confirmed')
    OR ep.payment_status IN ('proof_uploaded', 'confirmed') OR e.pricing_type = 'free' THEN
    RAISE EXCEPTION 'Payment proof cannot be submitted for this registration';
  END IF;
  IF object_path NOT LIKE auth.uid()::text || '/' || e.id::text || '/%'
    OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'payment-proofs' AND name = object_path) THEN
    RAISE EXCEPTION 'Payment proof file is missing';
  END IF;
  due := CASE WHEN e.pricing_type = 'deposit' THEN e.deposit_amount ELSE e.price END;
  IF due IS NULL OR due <= 0 THEN RAISE EXCEPTION 'Invalid payment amount'; END IF;
  INSERT INTO public.payments (participant_id, event_id, user_id, amount, currency, payment_method, status)
    VALUES (ep.id, e.id, ep.user_id, due, e.currency,
      COALESCE(ep.payment_method, (SELECT m FROM unnest(e.payment_methods) m WHERE m IN ('baridimob', 'ccp', 'bank_transfer') LIMIT 1)),
      'proof_uploaded') RETURNING id INTO payment_id;
  INSERT INTO public.payment_proofs (payment_id, user_id, file_url, notes)
    VALUES (payment_id, ep.user_id, object_path, left(proof_notes, 2000));
  UPDATE public.event_participants SET payment_status = 'proof_uploaded' WHERE id = ep.id;
  RETURN payment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_payment_proof(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(uuid, text, text) TO authenticated;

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
  SELECT * INTO pay FROM public.payments WHERE participant_id = ep.id AND status = 'proof_uploaded'
    ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  UPDATE public.payments SET status = CASE WHEN accepted THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END
    WHERE id = pay.id;
  UPDATE public.payment_proofs SET status = CASE WHEN accepted THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,
    reviewed_by = auth.uid(), reviewed_at = now() WHERE payment_id = pay.id;
  UPDATE public.event_participants SET
    status = CASE WHEN accepted THEN 'confirmed'::public.participant_status ELSE status END,
    payment_status = CASE WHEN accepted THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,
    amount_paid = CASE WHEN accepted THEN pay.amount ELSE amount_paid END
    WHERE id = ep.id RETURNING * INTO ep;
  INSERT INTO public.notifications (user_id, type, title, body, data) VALUES (
    ep.user_id, CASE WHEN accepted THEN 'payment_confirmed' ELSE 'payment_rejected' END,
    CASE WHEN accepted THEN 'Paiement confirmé' ELSE 'Preuve refusée' END,
    CASE WHEN accepted THEN 'Votre paiement a été validé.' ELSE 'Veuillez vérifier votre paiement et envoyer une nouvelle preuve.' END,
    jsonb_build_object('event_id', e.id));
  RETURN ep;
END;
$$;
REVOKE ALL ON FUNCTION public.review_payment(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_payment(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.refresh_review_statistics()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.is_organizer_review THEN
    UPDATE public.organizer_profiles SET
      average_rating = (SELECT avg(rating) FROM public.reviews WHERE reviewee_id = NEW.reviewee_id AND is_organizer_review),
      total_reviews = (SELECT count(*) FROM public.reviews WHERE reviewee_id = NEW.reviewee_id AND is_organizer_review)
      WHERE user_id = NEW.reviewee_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS refresh_review_statistics ON public.reviews;
CREATE TRIGGER refresh_review_statistics AFTER INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_review_statistics();

DROP POLICY IF EXISTS "Payments: user insert" ON public.payments;
DROP POLICY IF EXISTS "PaymentProofs: user upload" ON public.payment_proofs;

-- Replace any pre-existing permissive policies for this bucket only.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('payment-proofs', 'payment-proofs', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
  ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
CREATE OR REPLACE FUNCTION public.can_read_payment_proof(object_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.payment_proofs pp JOIN public.payments p ON p.id = pp.payment_id
    JOIN public.events e ON e.id = p.event_id
    WHERE (pp.file_url = object_name OR pp.file_url LIKE '%/payment-proofs/' || object_name)
      AND (pp.user_id = auth.uid() OR e.organizer_id = auth.uid()));
$$;
DROP POLICY IF EXISTS "Payment proofs: upload own" ON storage.objects;
CREATE POLICY "Payment proofs: upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Payment proofs: authorized read" ON storage.objects;
CREATE POLICY "Payment proofs: authorized read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND (
    (storage.foldername(name))[1] = auth.uid()::text OR public.can_read_payment_proof(name)));
DROP POLICY IF EXISTS "Payment proofs: restrict read" ON storage.objects;
CREATE POLICY "Payment proofs: restrict read" ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (bucket_id <> 'payment-proofs' OR (storage.foldername(name))[1] = auth.uid()::text OR public.can_read_payment_proof(name));
DROP POLICY IF EXISTS "Payment proofs: restrict insert" ON storage.objects;
CREATE POLICY "Payment proofs: restrict insert" ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id <> 'payment-proofs' OR (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Payment proofs: no overwrite" ON storage.objects;
CREATE POLICY "Payment proofs: no overwrite" ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (bucket_id <> 'payment-proofs') WITH CHECK (bucket_id <> 'payment-proofs');
DROP POLICY IF EXISTS "Payment proofs: no delete" ON storage.objects;
CREATE POLICY "Payment proofs: no delete" ON storage.objects AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (bucket_id <> 'payment-proofs' OR (
    (storage.foldername(name))[1] = auth.uid()::text AND NOT public.can_read_payment_proof(name)));
DROP POLICY IF EXISTS "Payment proofs: remove orphan" ON storage.objects;
CREATE POLICY "Payment proofs: remove orphan" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT public.can_read_payment_proof(name));

-- Avoid recursive chat_members RLS and prevent users adding themselves to arbitrary chats.
CREATE OR REPLACE FUNCTION public.is_chat_member(target_chat uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.chat_members cm JOIN public.profiles p ON p.user_id = cm.user_id
    WHERE cm.chat_id = target_chat AND cm.user_id = auth.uid() AND NOT p.is_banned);
$$;
DROP POLICY IF EXISTS "Chats: member read" ON public.chats;
CREATE POLICY "Chats: member read" ON public.chats FOR SELECT TO authenticated
  USING (public.is_chat_member(id) OR public.is_admin());
DROP POLICY IF EXISTS "ChatMembers: member read" ON public.chat_members;
CREATE POLICY "ChatMembers: member read" ON public.chat_members FOR SELECT TO authenticated
  USING (public.is_chat_member(chat_id) OR public.is_admin());
DROP POLICY IF EXISTS "ChatMembers: insert" ON public.chat_members;
CREATE POLICY "ChatMembers: insert" ON public.chat_members FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR (user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.chats c JOIN public.events e ON e.id = c.event_id
    WHERE c.id = chat_id AND (e.organizer_id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.event_participants ep WHERE ep.event_id = e.id
        AND ep.user_id = auth.uid() AND ep.status IN ('approved', 'confirmed', 'paid', 'checked_in'))))));

CREATE OR REPLACE FUNCTION public.sync_event_chat_membership()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  event_chat uuid;
  e public.events%ROWTYPE;
BEGIN
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id;
  SELECT id INTO event_chat FROM public.chats WHERE event_id = e.id AND type = 'event' LIMIT 1;
  IF NEW.status IN ('approved', 'payment_pending', 'paid', 'confirmed', 'checked_in') THEN
    IF event_chat IS NULL THEN
      INSERT INTO public.chats (event_id, type, name) VALUES (e.id, 'event', e.title) RETURNING id INTO event_chat;
    END IF;
    INSERT INTO public.chat_members (chat_id, user_id) VALUES (event_chat, e.organizer_id), (event_chat, NEW.user_id)
      ON CONFLICT (chat_id, user_id) DO NOTHING;
  ELSIF event_chat IS NOT NULL THEN
    DELETE FROM public.chat_members WHERE chat_id = event_chat AND user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sync_event_chat_membership ON public.event_participants;
CREATE TRIGGER sync_event_chat_membership AFTER INSERT OR UPDATE ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.sync_event_chat_membership();

-- Storage configuration for a fresh project. Public event/avatar media remains public.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('message-images', 'message-images', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
  ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
CREATE OR REPLACE FUNCTION public.can_access_chat_image(object_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.chats c
    WHERE c.id::text = (storage.foldername(object_name))[2] AND public.is_chat_member(c.id));
$$;
DROP POLICY IF EXISTS "Chat images: member read" ON storage.objects;
CREATE POLICY "Chat images: member read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'message-images' AND public.can_access_chat_image(name));
DROP POLICY IF EXISTS "Chat images: member upload" ON storage.objects;
CREATE POLICY "Chat images: member upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'message-images' AND public.can_access_chat_image(name));
DROP POLICY IF EXISTS "Chat images: restrict read" ON storage.objects;
CREATE POLICY "Chat images: restrict read" ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (bucket_id <> 'message-images' OR public.can_access_chat_image(name));
DROP POLICY IF EXISTS "Chat images: restrict insert" ON storage.objects;
CREATE POLICY "Chat images: restrict insert" ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id <> 'message-images' OR public.can_access_chat_image(name));
DROP POLICY IF EXISTS "Chat images: no overwrite" ON storage.objects;
CREATE POLICY "Chat images: no overwrite" ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (bucket_id <> 'message-images') WITH CHECK (bucket_id <> 'message-images');
DROP POLICY IF EXISTS "Chat images: no delete" ON storage.objects;
CREATE POLICY "Chat images: no delete" ON storage.objects AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (bucket_id <> 'message-images');
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('event-images', 'event-images', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp'])
  ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Public media: read" ON storage.objects;
CREATE POLICY "Public media: read" ON storage.objects FOR SELECT USING (bucket_id IN ('avatars', 'event-images'));
DROP POLICY IF EXISTS "Public media: owner insert" ON storage.objects;
CREATE POLICY "Public media: owner insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id IN ('avatars', 'event-images') AND (storage.foldername(name))[2] = auth.uid()::text);
DROP POLICY IF EXISTS "Public media: owner update" ON storage.objects;
CREATE POLICY "Public media: owner update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('avatars', 'event-images') AND (storage.foldername(name))[2] = auth.uid()::text)
  WITH CHECK (bucket_id IN ('avatars', 'event-images') AND (storage.foldername(name))[2] = auth.uid()::text);

DO $$
DECLARE table_name text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH table_name IN ARRAY ARRAY['messages', 'notifications'] LOOP
      IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = table_name) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
      END IF;
    END LOOP;
  END IF;
END;
$$;
DROP POLICY IF EXISTS "Notifications: system insert" ON public.notifications;
CREATE POLICY "Notifications: system insert" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR (type IN ('join_request_approved', 'join_request_rejected', 'organizer_announcement', 'event_cancelled', 'review_request') AND EXISTS (
    SELECT 1 FROM public.events e JOIN public.event_participants ep ON ep.event_id = e.id
    WHERE e.id::text = notifications.data->>'event_id' AND e.organizer_id = auth.uid()
      AND ep.user_id = notifications.user_id)));

NOTIFY pgrst, 'reload schema';
COMMIT;
