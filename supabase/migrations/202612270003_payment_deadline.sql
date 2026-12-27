BEGIN;

-- ── Payment before the event ───────────────────────────────────────────────
-- An organizer may ask members to pay a set number of hours before the start.
-- Stored relative to the start, so it stays right when the date moves or the
-- outing is copied to a new date.
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS payment_deadline_hours integer;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_payment_deadline_hours_check;
ALTER TABLE public.events ADD CONSTRAINT events_payment_deadline_hours_check
  CHECK (payment_deadline_hours IS NULL OR payment_deadline_hours BETWEEN 1 AND 720);

CREATE TABLE IF NOT EXISTS public.payment_reminder_deliveries (
  participant_id uuid PRIMARY KEY REFERENCES public.event_participants(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_reminder_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_reminder_deliveries FROM anon, authenticated;
GRANT ALL ON public.payment_reminder_deliveries TO service_role;

-- Members who still owe a payment hear about it once, in the 24 hours before the deadline.
CREATE OR REPLACE FUNCTION public.queue_payment_reminders()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record; inserted uuid; total integer := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Worker access required'; END IF;
  FOR r IN SELECT ep.id, ep.user_id, e.id AS event_id, e.title,
      e.start_date - make_interval(hours => e.payment_deadline_hours) AS deadline
    FROM public.event_participants ep JOIN public.events e ON e.id = ep.event_id
    WHERE e.status = 'published' AND e.payment_deadline_hours IS NOT NULL AND e.pricing_type <> 'free'
      AND ep.status IN ('approved', 'payment_pending') AND coalesce(ep.payment_status::text, '') NOT IN ('proof_uploaded', 'confirmed')
      AND e.start_date - make_interval(hours => e.payment_deadline_hours) > now()
      AND e.start_date - make_interval(hours => e.payment_deadline_hours) <= now() + interval '24 hours' LOOP
    inserted := NULL;
    INSERT INTO public.payment_reminder_deliveries(participant_id) VALUES (r.id) ON CONFLICT DO NOTHING RETURNING participant_id INTO inserted;
    IF inserted IS NOT NULL THEN
      INSERT INTO public.notifications(user_id, type, title, body, data) VALUES (r.user_id, 'payment_reminder', 'Paiement à régler',
        left('Réglez « ' || r.title || ' » avant le ' || to_char(r.deadline AT TIME ZONE 'Africa/Algiers', 'DD/MM à HH24:MI') || ' pour garder votre place.', 220),
        jsonb_build_object('event_id', r.event_id, 'payment', true));
      total := total + 1;
    END IF;
  END LOOP;
  RETURN total;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_payment_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.queue_payment_reminders() TO service_role;

-- The existing five-minute reminder job also sends payment reminders, so the
-- cron schedule does not need to change.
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
  DELETE FROM public.push_jobs WHERE created_at < now()-interval '7 days';
  RETURN total;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_event_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.queue_event_reminders() TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
