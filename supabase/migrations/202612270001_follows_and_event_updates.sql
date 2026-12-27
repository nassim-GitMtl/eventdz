BEGIN;

-- ── Following organizers ────────────────────────────────────────────────
-- Members follow organizers and hear when one of their outings is published.
CREATE TABLE IF NOT EXISTS public.organizer_follows (
  follower_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organizer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, organizer_id),
  CHECK (follower_id <> organizer_id)
);
CREATE INDEX IF NOT EXISTS organizer_follows_organizer_idx ON public.organizer_follows (organizer_id);
ALTER TABLE public.organizer_follows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organizer_follows FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.organizer_follows TO authenticated;
GRANT ALL ON public.organizer_follows TO service_role;

-- profiles rows are private, so the policy asks a definer function whether
-- the target is an active organizer instead of reading profiles directly.
CREATE OR REPLACE FUNCTION public.is_followable_organizer(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = target
    AND p.role IN ('organizer', 'verified_organizer') AND NOT p.is_banned)
$$;
REVOKE ALL ON FUNCTION public.is_followable_organizer(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_followable_organizer(uuid) TO authenticated;

-- Who follows whom stays private: members see only their own follows.
DROP POLICY IF EXISTS "Follows: own read" ON public.organizer_follows;
CREATE POLICY "Follows: own read" ON public.organizer_follows FOR SELECT TO authenticated
  USING (follower_id = auth.uid());
DROP POLICY IF EXISTS "Follows: own insert" ON public.organizer_follows;
CREATE POLICY "Follows: own insert" ON public.organizer_follows FOR INSERT TO authenticated
  WITH CHECK (follower_id = auth.uid() AND public.is_followable_organizer(organizer_id));
DROP POLICY IF EXISTS "Follows: own delete" ON public.organizer_follows;
CREATE POLICY "Follows: own delete" ON public.organizer_follows FOR DELETE TO authenticated
  USING (follower_id = auth.uid());

-- The number is public; the list is not.
CREATE OR REPLACE FUNCTION public.organizer_follower_count(target_organizer uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM public.organizer_follows WHERE organizer_id = target_organizer
$$;
REVOKE ALL ON FUNCTION public.organizer_follower_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.organizer_follower_count(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_followers_on_publish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE organizer_name text;
BEGIN
  IF NEW.status <> 'published' OR NOT NEW.is_public OR NEW.end_date <= now() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN IF OLD.status = 'published' THEN RETURN NEW; END IF; END IF;
  SELECT coalesce(nullif(trim(p.full_name), ''), 'Un organisateur') INTO organizer_name FROM public.profiles p WHERE p.user_id = NEW.organizer_id;
  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT f.follower_id, 'followed_organizer_published',
      'Nouvelle sortie de ' || coalesce(organizer_name, 'votre organisateur'),
      left('« ' || NEW.title || ' » · ' || to_char(NEW.start_date AT TIME ZONE 'Africa/Algiers', 'DD/MM à HH24:MI'), 220),
      jsonb_build_object('event_id', NEW.id, 'organizer_id', NEW.organizer_id)
    FROM public.organizer_follows f JOIN public.profiles p ON p.user_id = f.follower_id
    WHERE f.organizer_id = NEW.organizer_id AND NOT p.is_banned;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_followers_on_publish() FROM PUBLIC;
DROP TRIGGER IF EXISTS notify_followers_on_publish ON public.events;
CREATE TRIGGER notify_followers_on_publish AFTER INSERT OR UPDATE OF status ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.notify_followers_on_publish();

-- ── Changes to a published event ────────────────────────────────────────
-- Everyone registered or waiting hears about a new time, place or link, or a
-- cancellation, in one notification that says exactly what changed.
CREATE OR REPLACE FUNCTION public.notify_participants_on_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  changes text[] := '{}';
  place text;
  heading text;
  kind text := 'event_updated';
BEGIN
  IF OLD.status <> 'published' THEN RETURN NEW; END IF;
  IF NEW.status = 'cancelled' THEN
    kind := 'event_cancelled';
    heading := 'Sortie annulée : ' || NEW.title;
    changes := ARRAY['L’organisateur a annulé cette sortie.'];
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
DROP TRIGGER IF EXISTS notify_participants_on_change ON public.events;
CREATE TRIGGER notify_participants_on_change AFTER UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.notify_participants_on_change();

-- Organizers may also send an urgent announcement to their participants.
-- Unlike ordinary announcements, preferences do not mute it.
DROP POLICY IF EXISTS "Notifications: system insert" ON public.notifications;
CREATE POLICY "Notifications: system insert" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR (type IN ('join_request_approved', 'join_request_rejected', 'organizer_announcement',
    'urgent_announcement', 'event_cancelled', 'review_request') AND EXISTS (
    SELECT 1 FROM public.events e JOIN public.event_participants ep ON ep.event_id = e.id
    WHERE e.id::text = notifications.data->>'event_id' AND e.organizer_id = auth.uid()
      AND ep.user_id = notifications.user_id)));

-- An organizer's announcement posted in the event chat has already been notified
-- on its own: do not send a second "Nouveau message" for it.
CREATE OR REPLACE FUNCTION public.notify_chat_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  sender_name text;
BEGIN
  IF NEW.is_system_message THEN RETURN NEW; END IF;
  IF NEW.is_announcement AND EXISTS (
    SELECT 1 FROM public.chats c JOIN public.events e ON e.id = c.event_id
    WHERE c.id = NEW.chat_id AND e.organizer_id = NEW.sender_id) THEN RETURN NEW; END IF;
  SELECT p.full_name INTO sender_name FROM public.profiles p WHERE p.user_id = NEW.sender_id;
  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT cm.user_id, 'new_message', 'Nouveau message',
      left(coalesce(sender_name, 'Un membre') || ' : ' || CASE WHEN NEW.image_url IS NOT NULL THEN 'Image partagée' ELSE NEW.content END, 220),
      jsonb_build_object('chat_id', NEW.chat_id, 'message_id', NEW.id)
    FROM public.chat_members cm JOIN public.profiles p ON p.user_id = cm.user_id
    WHERE cm.chat_id = NEW.chat_id AND cm.user_id <> NEW.sender_id
      AND NOT coalesce(cm.is_muted, false) AND NOT p.is_banned;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_chat_message() FROM PUBLIC;

NOTIFY pgrst, 'reload schema';
COMMIT;
