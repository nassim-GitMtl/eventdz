BEGIN;

-- Every member can be reached: the phone typed at sign-up is kept, joining an
-- outing needs one, and members may add Instagram and Facebook. Organizers see
-- these only for people on their own outings (get_event_participants). The
-- public_profiles view is unchanged, so none of it is public.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS instagram text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS facebook text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_instagram_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_instagram_format CHECK (
  instagram IS NULL OR (instagram ~ '^https://www\.instagram\.com/[^[:space:]]+$' AND length(instagram) <= 200));
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_facebook_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_facebook_format CHECK (
  facebook IS NULL OR (facebook ~ '^https://www\.facebook\.com/[^[:space:]]+$' AND length(facebook) <= 200));
-- As permissive as request_organizer_access, which also writes this column.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_phone_format CHECK (
  phone IS NULL OR phone ~ '^\+?[0-9]{8,15}$');

-- The sign-up form sends full_name and phone; Google sends full_name or name.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  meta jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
  raw_phone text := regexp_replace(coalesce(meta->>'phone', ''), '[[:space:]().-]', '', 'g');
BEGIN
  IF raw_phone LIKE '00213%' THEN raw_phone := '0' || substr(raw_phone, 6);
  ELSIF raw_phone LIKE '+213%' THEN raw_phone := '0' || substr(raw_phone, 5);
  END IF;
  INSERT INTO public.profiles (user_id, full_name, email, role, phone)
  VALUES (
    NEW.id,
    coalesce(nullif(btrim(meta->>'full_name'), ''), nullif(btrim(meta->>'name'), ''), 'Utilisateur'),
    NEW.email,
    'user',
    CASE WHEN raw_phone ~ '^0[567][0-9]{8}$' THEN raw_phone END
  );
  RETURN NEW;
END;
$$;

-- Backstop for the app's "complete your profile" step: a new registration or
-- a rejoin needs a phone on the member's profile.
CREATE OR REPLACE FUNCTION public.require_member_phone()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' OR (OLD.status = 'cancelled' AND NEW.status <> 'cancelled') THEN
    IF NOT EXISTS (SELECT 1 FROM public.profiles p
      WHERE p.user_id = NEW.user_id AND nullif(btrim(p.phone), '') IS NOT NULL) THEN
      RAISE EXCEPTION 'Phone number required';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_member_phone() FROM PUBLIC;
DROP TRIGGER IF EXISTS require_member_phone ON public.event_participants;
CREATE TRIGGER require_member_phone BEFORE INSERT OR UPDATE ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.require_member_phone();

CREATE OR REPLACE FUNCTION public.get_event_participants(target_event uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_organizer_or_admin() OR NOT EXISTS (
    SELECT 1 FROM public.events WHERE id = target_event AND (organizer_id = auth.uid() OR public.is_admin())) THEN
    RAISE EXCEPTION 'Only the organizer can view participants';
  END IF;
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(ep) || jsonb_build_object('profile',
    jsonb_build_object('id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'phone', p.phone, 'email', p.email,
      'instagram', p.instagram, 'facebook', p.facebook)) ORDER BY ep.created_at DESC)
    FROM public.event_participants ep JOIN public.profiles p ON p.user_id = ep.user_id
    WHERE ep.event_id = target_event), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.get_event_participants(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_event_participants(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
