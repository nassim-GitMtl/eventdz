BEGIN;
DROP FUNCTION IF EXISTS public.ensure_event_organizer();

CREATE TABLE IF NOT EXISTS public.organizer_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL CHECK (phone ~ '^\+?[0-9]{8,15}$'),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id),
  contacted_at timestamptz,
  review_note text
);
ALTER TABLE public.organizer_access_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organizer_access_requests FROM anon, authenticated;
GRANT SELECT ON public.organizer_access_requests TO authenticated;
GRANT ALL ON public.organizer_access_requests TO service_role;
DROP POLICY IF EXISTS "Organizer requests: private read" ON public.organizer_access_requests;
CREATE POLICY "Organizer requests: private read" ON public.organizer_access_requests
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin());

CREATE OR REPLACE FUNCTION public.guard_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.role <> 'user' OR NEW.is_verified OR NEW.is_banned THEN
      RAISE EXCEPTION 'Privileged profile fields require an administrator';
    END IF;
  ELSE
    IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.id IS DISTINCT FROM OLD.id
      OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
      OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
      OR NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Privileged profile fields require an administrator';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP POLICY IF EXISTS "OrganizerProfiles: own insert" ON public.organizer_profiles;
CREATE POLICY "OrganizerProfiles: own insert" ON public.organizer_profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_organizer_or_admin());

CREATE OR REPLACE FUNCTION public.request_organizer_access(contact_phone text, request_message text)
RETURNS public.organizer_access_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  actor uuid := auth.uid();
  account public.profiles%ROWTYPE;
  request public.organizer_access_requests%ROWTYPE;
  normalized_phone text := regexp_replace(btrim(contact_phone), '[[:space:]().-]', '', 'g');
BEGIN
  SELECT * INTO account FROM public.profiles WHERE user_id = actor FOR UPDATE;
  IF actor IS NULL OR NOT FOUND OR account.is_banned THEN
    RAISE EXCEPTION 'An active account is required';
  END IF;
  IF account.role <> 'user' THEN RAISE EXCEPTION 'Organizer access is already enabled'; END IF;
  IF normalized_phone IS NULL OR normalized_phone !~ '^\+?[0-9]{8,15}$' THEN
    RAISE EXCEPTION 'A valid phone number is required';
  END IF;
  IF request_message IS NULL OR char_length(btrim(request_message)) NOT BETWEEN 10 AND 2000 THEN
    RAISE EXCEPTION 'Describe your events in 10 to 2000 characters';
  END IF;
  SELECT * INTO request FROM public.organizer_access_requests WHERE user_id = actor;
  IF FOUND AND request.status = 'pending' THEN RAISE EXCEPTION 'Your request is already pending'; END IF;
  INSERT INTO public.organizer_access_requests (user_id, full_name, phone, message)
    VALUES (actor, account.full_name, normalized_phone, btrim(request_message))
    ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone,
      message = EXCLUDED.message, status = 'pending', updated_at = now(),
      reviewed_at = NULL, reviewed_by = NULL, contacted_at = NULL, review_note = NULL
    RETURNING * INTO request;
  UPDATE public.profiles SET phone = normalized_phone WHERE user_id = actor;
  RETURN request;
END;
$$;
REVOKE ALL ON FUNCTION public.request_organizer_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_organizer_access(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.review_organizer_access(request_id uuid, approve boolean, contacted boolean, note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  request public.organizer_access_requests%ROWTYPE;
  account public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Only an administrator can review requests'; END IF;
  IF approve IS NULL THEN RAISE EXCEPTION 'Choose an approval decision'; END IF;
  -- Keep the same profile-then-request lock order as submission.
  SELECT p.* INTO account FROM public.profiles p JOIN public.organizer_access_requests r
    ON r.user_id = p.user_id WHERE r.id = request_id FOR UPDATE OF p;
  SELECT * INTO request FROM public.organizer_access_requests WHERE id = request_id FOR UPDATE;
  IF NOT FOUND OR request.status <> 'pending' THEN RAISE EXCEPTION 'This request is not pending'; END IF;
  IF approve AND (contacted IS DISTINCT FROM true OR account.is_banned) THEN
    RAISE EXCEPTION 'Contact the applicant before approving an active account';
  END IF;
  IF NOT approve AND char_length(btrim(COALESCE(note, ''))) = 0 THEN RAISE EXCEPTION 'A rejection reason is required'; END IF;
  IF char_length(COALESCE(note, '')) > 2000 THEN RAISE EXCEPTION 'Review note is too long'; END IF;
  IF approve THEN
    UPDATE public.profiles SET role = 'organizer' WHERE user_id = request.user_id AND role = 'user';
    INSERT INTO public.organizer_profiles (user_id) VALUES (request.user_id) ON CONFLICT (user_id) DO NOTHING;
  END IF;
  UPDATE public.organizer_access_requests SET status = CASE WHEN approve THEN 'approved' ELSE 'rejected' END,
    reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now(),
    contacted_at = CASE WHEN contacted THEN now() ELSE NULL END, review_note = btrim(COALESCE(note, ''))
    WHERE id = request_id;
  INSERT INTO public.admin_actions (admin_id, action_type, target_type, target_id, reason, metadata)
    VALUES (auth.uid(), CASE WHEN approve THEN 'approve_organizer_access' ELSE 'reject_organizer_access' END,
      'organizer_access_request', request_id::text, btrim(COALESCE(note, '')),
      jsonb_build_object('user_id', request.user_id, 'contacted', COALESCE(contacted, false)));
END;
$$;
REVOKE ALL ON FUNCTION public.review_organizer_access(uuid, boolean, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_organizer_access(uuid, boolean, boolean, text) TO authenticated;
COMMIT;
