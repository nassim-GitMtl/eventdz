BEGIN;

-- ── Reviews after an outing ────────────────────────────────────────────────
-- Members rate the organizer of an outing they attended, once it has ended and
-- for 30 days after. They can change or remove their own review in that time.
-- Before this, any confirmed participant could rate any member, even before
-- the outing took place.

ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_comment_length;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_comment_length
  CHECK (comment IS NULL OR char_length(comment) <= 1000);
ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_tags_count;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_tags_count
  CHECK (tags IS NULL OR cardinality(tags) <= 6);
CREATE INDEX IF NOT EXISTS reviews_event_idx ON public.reviews(event_id);
CREATE INDEX IF NOT EXISTS reviews_reviewee_idx ON public.reviews(reviewee_id, created_at DESC);

-- True when the signed-in member may review this outing's organizer now.
CREATE OR REPLACE FUNCTION public.can_review_event(target_event uuid, target_reviewee uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.events e
    JOIN public.event_participants ep ON ep.event_id = e.id AND ep.user_id = auth.uid()
    WHERE e.id = target_event AND e.organizer_id = target_reviewee AND e.organizer_id <> auth.uid()
      AND e.status IN ('published', 'full', 'closed', 'completed')
      AND e.end_date < now() AND e.end_date > now() - interval '30 days'
      AND ep.status IN ('approved', 'paid', 'confirmed', 'checked_in'))
$$;
REVOKE ALL ON FUNCTION public.can_review_event(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_review_event(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Reviews: user submit" ON public.reviews;
CREATE POLICY "Reviews: user submit" ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (reviewer_id = (SELECT auth.uid()) AND is_organizer_review
    AND public.can_review_event(event_id, reviewee_id));
DROP POLICY IF EXISTS "Reviews: author edit" ON public.reviews;
CREATE POLICY "Reviews: author edit" ON public.reviews FOR UPDATE TO authenticated
  USING (reviewer_id = (SELECT auth.uid()))
  WITH CHECK (reviewer_id = (SELECT auth.uid()) AND is_organizer_review
    AND public.can_review_event(event_id, reviewee_id));
DROP POLICY IF EXISTS "Reviews: author or admin delete" ON public.reviews;
CREATE POLICY "Reviews: author or admin delete" ON public.reviews FOR DELETE TO authenticated
  USING (reviewer_id = (SELECT auth.uid()) OR public.is_admin());

-- Only the rating, tags and comment change; dates are set by the server.
CREATE OR REPLACE FUNCTION public.guard_review_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
    NEW.updated_at := NULL;
  ELSE
    IF NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id
      OR NEW.reviewee_id IS DISTINCT FROM OLD.reviewee_id
      OR NEW.is_organizer_review IS DISTINCT FROM OLD.is_organizer_review
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Only the rating, tags and comment of a review can change';
    END IF;
    NEW.updated_at := now();
  END IF;
  NEW.comment := nullif(btrim(NEW.comment), '');
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_review_write ON public.reviews;
CREATE TRIGGER guard_review_write BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_write();

-- The organizer's average and count follow every new, changed or removed review,
-- and the organizer hears about each new one.
CREATE OR REPLACE FUNCTION public.refresh_review_statistics()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.reviewee_id ELSE NEW.reviewee_id END;
  outing text;
BEGIN
  UPDATE public.organizer_profiles SET
    average_rating = coalesce((SELECT round(avg(rating), 2) FROM public.reviews WHERE reviewee_id = target AND is_organizer_review), 0),
    total_reviews = (SELECT count(*) FROM public.reviews WHERE reviewee_id = target AND is_organizer_review)
    WHERE user_id = target;
  IF TG_OP = 'INSERT' AND NEW.is_organizer_review THEN
    SELECT title INTO outing FROM public.events WHERE id = NEW.event_id;
    INSERT INTO public.notifications(user_id, type, title, body, data) VALUES (NEW.reviewee_id, 'new_review',
      'Nouvel avis : ' || NEW.rating || ' sur 5',
      left('Un participant a donné son avis sur « ' || coalesce(outing, 'votre sortie') || ' ».', 220),
      jsonb_build_object('event_id', NEW.event_id, 'review', true));
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS refresh_review_statistics ON public.reviews;
CREATE TRIGGER refresh_review_statistics AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_review_statistics();

-- ── Asking for a review ────────────────────────────────────────────────────
-- The morning after an outing (10:00 in Algiers), each member who attended and
-- has not reviewed it yet gets one request. Outings that ended more than a week
-- ago are left alone, so nothing old is sent when this ships.
CREATE TABLE IF NOT EXISTS public.review_request_deliveries (
  participant_id uuid PRIMARY KEY REFERENCES public.event_participants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.review_request_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.review_request_deliveries FROM anon, authenticated;
GRANT ALL ON public.review_request_deliveries TO service_role;

CREATE OR REPLACE FUNCTION public.queue_review_requests()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; inserted uuid; total integer := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Worker access required'; END IF;
  FOR r IN SELECT ep.id, ep.user_id, e.id AS event_id, e.title
    FROM public.event_participants ep JOIN public.events e ON e.id = ep.event_id
    WHERE e.status IN ('published', 'full', 'closed', 'completed')
      AND ep.status IN ('approved', 'paid', 'confirmed', 'checked_in')
      AND ep.user_id <> e.organizer_id
      AND e.end_date < now() AND e.end_date > now() - interval '7 days'
      AND now() >= (date_trunc('day', e.end_date AT TIME ZONE 'Africa/Algiers') + interval '1 day 10 hours') AT TIME ZONE 'Africa/Algiers'
      AND NOT EXISTS (SELECT 1 FROM public.reviews rv
        WHERE rv.event_id = e.id AND rv.reviewer_id = ep.user_id AND rv.is_organizer_review) LOOP
    inserted := NULL;
    INSERT INTO public.review_request_deliveries(participant_id) VALUES (r.id) ON CONFLICT DO NOTHING RETURNING participant_id INTO inserted;
    IF inserted IS NOT NULL THEN
      INSERT INTO public.notifications(user_id, type, title, body, data) VALUES (r.user_id, 'review_request',
        'Comment s’est passée la sortie ?',
        left('Donnez votre avis sur « ' || r.title || ' ». Il aide les autres membres à choisir leurs sorties.', 220),
        jsonb_build_object('event_id', r.event_id, 'review', true));
      total := total + 1;
    END IF;
  END LOOP;
  RETURN total;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_review_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.queue_review_requests() TO service_role;

-- The every-minute reminder job also sends review requests, so the cron
-- schedule does not need to change. Same body as 202612270003, plus one line.
CREATE OR REPLACE FUNCTION public.queue_event_reminders()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; inserted uuid; total integer := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Worker access required'; END IF;
  FOR r IN SELECT ep.id,ep.user_id,e.id AS event_id FROM public.event_participants ep JOIN public.events e ON e.id=ep.event_id
    WHERE e.status='published' AND e.start_date>now() AND e.start_date<=now()+interval '24 hours'
      AND ep.status IN ('approved','payment_pending','paid','confirmed') LOOP
    inserted := NULL;
    INSERT INTO public.reminder_deliveries(participant_id) VALUES(r.id) ON CONFLICT DO NOTHING RETURNING participant_id INTO inserted;
    IF inserted IS NOT NULL THEN
      INSERT INTO public.notifications(user_id,type,title,body,data) VALUES(r.user_id,'event_reminder','Votre sortie approche','Votre sortie commence dans moins de 24 heures. Vérifiez les détails et votre inscription.',jsonb_build_object('event_id',r.event_id));
      total := total+1;
    END IF;
  END LOOP;
  total := total + public.queue_payment_reminders();
  total := total + public.queue_review_requests();
  DELETE FROM public.push_jobs WHERE created_at < now()-interval '7 days';
  RETURN total;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_event_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.queue_event_reminders() TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
