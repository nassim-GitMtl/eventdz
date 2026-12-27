BEGIN;

-- ── Wilaya alerts ─────────────────────────────────────────────────────────
-- A member picks the wilayas they care about and hears about every new public
-- outing published there. Their choices are private.
CREATE TABLE IF NOT EXISTS public.wilaya_alerts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wilaya_id integer NOT NULL REFERENCES public.wilayas(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, wilaya_id)
);
CREATE INDEX IF NOT EXISTS wilaya_alerts_wilaya_idx ON public.wilaya_alerts (wilaya_id);
ALTER TABLE public.wilaya_alerts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wilaya_alerts FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.wilaya_alerts TO authenticated;
GRANT ALL ON public.wilaya_alerts TO service_role;

DROP POLICY IF EXISTS "Wilaya alerts: own read" ON public.wilaya_alerts;
CREATE POLICY "Wilaya alerts: own read" ON public.wilaya_alerts FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Wilaya alerts: own insert" ON public.wilaya_alerts;
CREATE POLICY "Wilaya alerts: own insert" ON public.wilaya_alerts FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Wilaya alerts: own delete" ON public.wilaya_alerts;
CREATE POLICY "Wilaya alerts: own delete" ON public.wilaya_alerts FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- One notification per member, when an outing first goes live in their wilaya.
-- Followers of the organizer already get "Nouvelle sortie de …", so they are
-- skipped here, and so are members the event is not open to.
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
      AND NOT ((NEW.is_women_only OR NEW.gender_restriction::text = 'female') AND p.gender = 'male')
      AND NOT (NEW.gender_restriction::text = 'male' AND p.gender = 'female');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_wilaya_alerts_on_publish() FROM PUBLIC;
DROP TRIGGER IF EXISTS notify_wilaya_alerts_on_publish ON public.events;
CREATE TRIGGER notify_wilaya_alerts_on_publish AFTER INSERT OR UPDATE OF status ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.notify_wilaya_alerts_on_publish();

NOTIFY pgrst, 'reload schema';
COMMIT;
