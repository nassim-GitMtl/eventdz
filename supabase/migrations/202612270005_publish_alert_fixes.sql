-- Publish alerts: send each member one "new outing" alert per event, even when
-- the organizer takes it offline and publishes it again, and only tell
-- followers about outings they are allowed to join. A member whose gender is
-- unknown is not left out.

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
    WHERE f.organizer_id = NEW.organizer_id AND NOT p.is_banned
      AND NOT ((NEW.is_women_only OR NEW.gender_restriction::text = 'female') AND coalesce(p.gender::text, '') = 'male')
      AND NOT (NEW.gender_restriction::text = 'male' AND coalesce(p.gender::text, '') = 'female')
      AND NOT EXISTS (SELECT 1 FROM public.notifications n
        WHERE n.user_id = f.follower_id AND n.type IN ('followed_organizer_published', 'wilaya_new_event') AND n.data->>'event_id' = NEW.id::text);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_followers_on_publish() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.notify_wilaya_alerts_on_publish()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE place text;
BEGIN
  IF NEW.status <> 'published' OR NOT NEW.is_public OR NEW.wilaya_id IS NULL OR NEW.end_date <= now() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN IF OLD.status = 'published' THEN RETURN NEW; END IF; END IF;
  SELECT w.name_fr INTO place FROM public.wilayas w WHERE w.id = NEW.wilaya_id;
  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT a.user_id, 'wilaya_new_event',
      'Nouvelle sortie à ' || coalesce(place, 'votre wilaya'),
      left('« ' || NEW.title || ' » · ' || to_char(NEW.start_date AT TIME ZONE 'Africa/Algiers', 'DD/MM à HH24:MI'), 220),
      jsonb_build_object('event_id', NEW.id, 'wilaya_id', NEW.wilaya_id)
    FROM public.wilaya_alerts a JOIN public.profiles p ON p.user_id = a.user_id
    WHERE a.wilaya_id = NEW.wilaya_id AND a.user_id <> NEW.organizer_id AND NOT p.is_banned
      AND NOT EXISTS (SELECT 1 FROM public.organizer_follows f WHERE f.follower_id = a.user_id AND f.organizer_id = NEW.organizer_id)
      AND NOT ((NEW.is_women_only OR NEW.gender_restriction::text = 'female') AND coalesce(p.gender::text, '') = 'male')
      AND NOT (NEW.gender_restriction::text = 'male' AND coalesce(p.gender::text, '') = 'female')
      AND NOT EXISTS (SELECT 1 FROM public.notifications n
        WHERE n.user_id = a.user_id AND n.type IN ('followed_organizer_published', 'wilaya_new_event') AND n.data->>'event_id' = NEW.id::text);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_wilaya_alerts_on_publish() FROM PUBLIC;

NOTIFY pgrst, 'reload schema';
