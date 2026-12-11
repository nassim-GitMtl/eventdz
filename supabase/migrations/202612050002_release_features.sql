BEGIN;

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  messages boolean NOT NULL DEFAULT true,
  reminders boolean NOT NULL DEFAULT true,
  announcements boolean NOT NULL DEFAULT true,
  push_enabled boolean NOT NULL DEFAULT false
);
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_preferences FROM anon, authenticated;
GRANT SELECT ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
CREATE POLICY "Preferences: own read" ON public.notification_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.save_notification_preferences(messages_enabled boolean, reminders_enabled boolean, announcements_enabled boolean, enable_push boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND NOT is_banned) THEN RAISE EXCEPTION 'Active account required'; END IF;
  INSERT INTO public.notification_preferences(user_id, messages, reminders, announcements, push_enabled)
    VALUES (auth.uid(), messages_enabled, reminders_enabled, announcements_enabled, enable_push)
    ON CONFLICT(user_id) DO UPDATE SET messages = EXCLUDED.messages, reminders = EXCLUDED.reminders,
      announcements = EXCLUDED.announcements, push_enabled = EXCLUDED.push_enabled;
END;
$$;
REVOKE ALL ON FUNCTION public.save_notification_preferences(boolean, boolean, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_notification_preferences(boolean, boolean, boolean, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.filter_notification_preferences()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE pref public.notification_preferences%ROWTYPE;
BEGIN
  SELECT * INTO pref FROM public.notification_preferences WHERE user_id = NEW.user_id;
  IF FOUND AND ((NEW.type = 'new_message' AND NOT pref.messages) OR
    (NEW.type = 'event_reminder' AND NOT pref.reminders) OR
    (NEW.type = 'organizer_announcement' AND NOT pref.announcements)) THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER filter_notification_preferences BEFORE INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.filter_notification_preferences();

CREATE OR REPLACE FUNCTION public.notify_approval_queue()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE section text; destination uuid; heading text;
BEGIN
  IF TG_TABLE_NAME = 'events' THEN
    IF NEW.status <> 'pending_approval' THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' THEN IF OLD.status = NEW.status THEN RETURN NEW; END IF; END IF;
    section := 'events'; destination := NEW.id; heading := 'Événement à modérer';
  ELSE
    IF TG_OP = 'UPDATE' AND NEW.status <> 'pending' AND OLD.status = 'pending' THEN
      INSERT INTO public.notifications(user_id, type, title, body, data) VALUES (NEW.user_id, 'organizer_access_reviewed',
        CASE WHEN NEW.status = 'approved' THEN 'Accès organisateur approuvé' ELSE 'Demande organisateur refusée' END,
        CASE WHEN NEW.status = 'approved' THEN 'Vous pouvez préparer vos sorties. Leur publication reste soumise à modération.' ELSE 'Consultez le suivi de votre demande pour connaître le motif.' END,
        jsonb_build_object('organizer_access', true));
    END IF;
    IF NEW.status <> 'pending' THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' THEN IF OLD.status = NEW.status THEN RETURN NEW; END IF; END IF;
    section := 'organizers'; destination := NEW.id; heading := 'Demande organisateur à examiner';
  END IF;
  INSERT INTO public.notifications(user_id, type, title, body, data)
    SELECT p.user_id, 'admin_review_required', heading, 'Une nouvelle demande attend votre examen.',
      jsonb_build_object('admin_section', section, 'request_id', destination)
    FROM public.profiles p WHERE p.role = 'admin' AND NOT p.is_banned;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_event_approval AFTER INSERT OR UPDATE OF status ON public.events FOR EACH ROW EXECUTE FUNCTION public.notify_approval_queue();
CREATE TRIGGER notify_organizer_approval AFTER INSERT OR UPDATE OF status ON public.organizer_access_requests FOR EACH ROW EXECUTE FUNCTION public.notify_approval_queue();

CREATE TABLE IF NOT EXISTS public.refund_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL UNIQUE REFERENCES public.event_participants(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved')),
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
ALTER TABLE public.refund_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.refund_requests FROM anon, authenticated;
GRANT SELECT ON public.refund_requests TO authenticated;
GRANT ALL ON public.refund_requests TO service_role;
CREATE POLICY "Refund requests: private read" ON public.refund_requests FOR SELECT TO authenticated USING
  (user_id = auth.uid() OR public.is_admin() OR EXISTS(SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.cancel_registration(registration_id uuid, request_refund boolean DEFAULT false)
RETURNS public.event_participants LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE ep public.event_participants%ROWTYPE; e public.events%ROWTYPE;
BEGIN
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found'; END IF;
  SELECT * INTO e FROM public.events WHERE id = ep.event_id FOR UPDATE;
  SELECT * INTO ep FROM public.event_participants WHERE id = registration_id FOR UPDATE;
  IF ep.status = 'cancelled' THEN RETURN ep; END IF;
  IF ep.status NOT IN ('pending','waitlisted','approved','payment_pending','paid','confirmed') OR e.end_date <= now() THEN
    RAISE EXCEPTION 'This registration cannot be cancelled'; END IF;
  UPDATE public.event_participants SET status = 'cancelled', updated_at = now() WHERE id = ep.id RETURNING * INTO ep;
  IF request_refund AND (ep.payment_status = 'confirmed' OR coalesce(ep.amount_paid,0) > 0) THEN
    INSERT INTO public.refund_requests(participant_id,event_id,user_id) VALUES(ep.id,e.id,ep.user_id) ON CONFLICT(participant_id) DO NOTHING;
  END IF;
  RETURN ep;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_registration(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_registration(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_registration_cancellation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE;
BEGIN
  IF NEW.status <> 'cancelled' OR OLD.status = 'cancelled' THEN RETURN NEW; END IF;
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id;
  INSERT INTO public.notifications(user_id,type,title,body,data) VALUES
    (NEW.user_id,'registration_cancelled','Inscription annulée','Votre annulation est enregistrée. Aucun remboursement automatique n’a été effectué.',jsonb_build_object('event_id',e.id)),
    (e.organizer_id,'participant_cancelled','Participation annulée','Un participant a annulé. Vérifiez les demandes de remboursement éventuelles dans votre tableau de bord.',jsonb_build_object('event_id',e.id));
  IF OLD.status IN ('approved','payment_pending','paid','confirmed','checked_in') AND e.waitlist_enabled AND e.status = 'published' AND e.end_date > now() THEN
    INSERT INTO public.notifications(user_id,type,title,body,data)
      SELECT ep.user_id,'waitlist_available','Une place est disponible',
        'Une place s’est libérée. Contactez l’organisateur pour confirmer votre participation. Cette notification ne réserve pas de place.',jsonb_build_object('event_id',e.id)
      FROM public.event_participants ep WHERE ep.event_id = e.id AND ep.status = 'waitlisted';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_registration_cancellation AFTER UPDATE OF status ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.notify_registration_cancellation();

CREATE OR REPLACE FUNCTION public.resolve_refund_request(target_request uuid, resolution text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.refund_requests%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.refund_requests WHERE id = target_request FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND NOT is_banned)
    OR NOT EXISTS(SELECT 1 FROM public.events WHERE id = r.event_id AND (organizer_id = auth.uid() OR public.is_admin())) THEN RAISE EXCEPTION 'Organizer access required'; END IF;
  IF char_length(btrim(coalesce(resolution,''))) NOT BETWEEN 5 AND 1000 THEN RAISE EXCEPTION 'Describe the resolution in 5 to 1000 characters'; END IF;
  IF r.status = 'resolved' THEN RETURN; END IF;
  UPDATE public.refund_requests SET status='resolved', resolution_note=btrim(resolution), resolved_at=now() WHERE id=r.id;
  INSERT INTO public.notifications(user_id,type,title,body,data) VALUES(r.user_id,'refund_request_resolved','Demande de remboursement traitée','Consultez la réponse de l’organisateur dans le suivi de votre inscription.',jsonb_build_object('event_id',r.event_id));
END;
$$;
REVOKE ALL ON FUNCTION public.resolve_refund_request(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_refund_request(uuid,text) TO authenticated;

-- The unguessable token identifies a ticket; authorization and eligibility are checked separately.
ALTER TABLE public.event_participants ADD COLUMN IF NOT EXISTS ticket_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS event_participant_ticket_idx ON public.event_participants(ticket_token);
CREATE OR REPLACE FUNCTION public.guard_ticket_token()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE;
BEGIN
  IF NEW.ticket_token IS DISTINCT FROM OLD.ticket_token THEN RAISE EXCEPTION 'Ticket identity cannot change'; END IF;
  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
    SELECT * INTO e FROM public.events WHERE id=NEW.event_id;
    IF OLD.status NOT IN ('pending','waitlisted','approved','payment_pending','paid','confirmed') OR e.end_date<=now() THEN RAISE EXCEPTION 'This registration cannot be cancelled'; END IF;
  END IF;
  IF NEW.status = 'checked_in' AND OLD.status <> 'checked_in' THEN
    SELECT * INTO e FROM public.events WHERE id=NEW.event_id;
    IF e.status <> 'published' OR e.end_date < now() OR e.start_date > now()+interval '12 hours' OR
      (e.pricing_type <> 'free' AND NEW.payment_status IS DISTINCT FROM 'confirmed') THEN RAISE EXCEPTION 'Ticket is not eligible for check-in'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_ticket_token BEFORE UPDATE ON public.event_participants FOR EACH ROW EXECUTE FUNCTION public.guard_ticket_token();
CREATE OR REPLACE FUNCTION public.check_in_ticket(target_event uuid, token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE; ep public.event_participants%ROWTYPE; attendee text; already boolean;
BEGIN
  SELECT * INTO e FROM public.events WHERE id = target_event FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND NOT is_banned)
    OR NOT(e.organizer_id=auth.uid() OR public.is_admin()) THEN RAISE EXCEPTION 'Organizer access required'; END IF;
  IF e.status <> 'published' OR e.end_date < now() OR e.start_date > now() + interval '12 hours' THEN RAISE EXCEPTION 'Check-in is not open for this event'; END IF;
  SELECT * INTO ep FROM public.event_participants WHERE ticket_token=token AND event_id=e.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not valid for this event'; END IF;
  IF ep.status NOT IN ('approved','paid','confirmed','checked_in') OR (e.pricing_type <> 'free' AND ep.payment_status IS DISTINCT FROM 'confirmed') THEN
    RAISE EXCEPTION 'Ticket is not eligible for check-in'; END IF;
  already := ep.status='checked_in';
  IF NOT already THEN UPDATE public.event_participants SET status='checked_in',checked_in_at=now(),updated_at=now() WHERE id=ep.id RETURNING * INTO ep; END IF;
  SELECT full_name INTO attendee FROM public.profiles WHERE user_id=ep.user_id;
  RETURN jsonb_build_object('participant_id',ep.id,'full_name',attendee,'already_checked_in',already,'checked_in_at',ep.checked_in_at);
END;
$$;
REVOKE ALL ON FUNCTION public.check_in_ticket(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_in_ticket(uuid,uuid) TO authenticated;

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE, p256dh text NOT NULL, auth_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT SELECT, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
CREATE POLICY "Push: own read" ON public.push_subscriptions FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "Push: own delete" ON public.push_subscriptions FOR DELETE TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.register_push_subscription(push_endpoint text, public_key text, auth_secret text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND NOT is_banned) THEN RAISE EXCEPTION 'Active account required'; END IF;
  IF push_endpoint !~ '^https://(fcm[.]googleapis[.]com|[a-z0-9.-]+[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com|[a-z0-9.-]+[.]notify[.]windows[.]com)/[^[:space:]]+$'
    OR length(push_endpoint)>2048 OR public_key !~ '^[A-Za-z0-9_-]{80,100}$' OR auth_secret !~ '^[A-Za-z0-9_-]{16,32}$' THEN RAISE EXCEPTION 'Unsupported push subscription'; END IF;
  IF (SELECT count(*) FROM public.push_subscriptions WHERE user_id=auth.uid()) >= 10
    AND NOT EXISTS(SELECT 1 FROM public.push_subscriptions WHERE endpoint=push_endpoint AND user_id=auth.uid()) THEN RAISE EXCEPTION 'Device limit reached'; END IF;
  INSERT INTO public.push_subscriptions(user_id,endpoint,p256dh,auth_key) VALUES(auth.uid(),push_endpoint,public_key,auth_secret)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh=EXCLUDED.p256dh,auth_key=EXCLUDED.auth_key WHERE public.push_subscriptions.user_id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Subscription belongs to another account; disable it before switching accounts'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.register_push_subscription(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text,text,text) TO authenticated;

CREATE TABLE IF NOT EXISTS public.push_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), notification_id uuid UNIQUE NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, attempts integer NOT NULL DEFAULT 0,
  locked_at timestamptz, completed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_jobs FROM anon, authenticated;
GRANT ALL ON public.push_jobs TO service_role;
CREATE OR REPLACE FUNCTION public.queue_notification_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM public.notification_preferences WHERE user_id=NEW.user_id AND push_enabled) THEN
    INSERT INTO public.push_jobs(notification_id,user_id) VALUES(NEW.id,NEW.user_id) ON CONFLICT(notification_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER queue_notification_push AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.queue_notification_push();
CREATE OR REPLACE FUNCTION public.claim_push_jobs()
RETURNS SETOF public.push_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Worker access required'; END IF;
  RETURN QUERY UPDATE public.push_jobs SET locked_at=now(), attempts=attempts+1 WHERE id IN
    (SELECT id FROM public.push_jobs WHERE completed_at IS NULL AND attempts<5 AND created_at>now()-interval '1 day'
      AND (locked_at IS NULL OR locked_at<now()-interval '2 minutes') ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 5)
    RETURNING *;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_push_jobs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_push_jobs() TO service_role;

CREATE TABLE IF NOT EXISTS public.reminder_deliveries (
  participant_id uuid PRIMARY KEY REFERENCES public.event_participants(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.reminder_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reminder_deliveries FROM anon, authenticated;
GRANT ALL ON public.reminder_deliveries TO service_role;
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
  DELETE FROM public.push_jobs WHERE created_at < now()-interval '7 days';
  RETURN total;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_event_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.queue_event_reminders() TO service_role;

CREATE TABLE IF NOT EXISTS public.runtime_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reporter uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  error_code text NOT NULL, page text NOT NULL, bucket text NOT NULL UNIQUE,
  occurrences integer NOT NULL DEFAULT 1, first_seen timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.runtime_errors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.runtime_errors FROM anon, authenticated;
GRANT SELECT ON public.runtime_errors TO authenticated;
GRANT ALL ON public.runtime_errors TO service_role;
CREATE POLICY "Errors: admin read" ON public.runtime_errors FOR SELECT TO authenticated USING(public.is_admin());
CREATE OR REPLACE FUNCTION public.record_runtime_error(code text, page_path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE key text; first_report boolean;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND NOT is_banned) THEN RAISE EXCEPTION 'Active account required'; END IF;
  IF code NOT IN ('render_error','chunk_error','unhandled_error','unhandled_rejection','server_error','push_delivery_error') OR
    page_path NOT IN ('/','/explore','/events/[id]','/events/create','/messages','/notifications','/profile','/dashboard','/admin','/organizer-access','/auth','/other') THEN RAISE EXCEPTION 'Invalid error category'; END IF;
  key := coalesce(auth.uid()::text,'server')||':'||code||':'||page_path||':'||date_trunc('hour',now())::text;
  SELECT NOT EXISTS(SELECT 1 FROM public.runtime_errors WHERE error_code=code AND page=page_path AND last_seen>now()-interval '1 hour') INTO first_report;
  INSERT INTO public.runtime_errors(reporter,error_code,page,bucket) VALUES(auth.uid(),code,page_path,key)
    ON CONFLICT(bucket) DO UPDATE SET occurrences=least(public.runtime_errors.occurrences+1,1000),last_seen=now();
  IF first_report THEN INSERT INTO public.notifications(user_id,type,title,body,data)
    SELECT user_id,'runtime_error','Erreur technique à examiner','Une erreur a été signalée. Consultez le suivi technique.',jsonb_build_object('admin_section','monitoring') FROM public.profiles WHERE role='admin' AND NOT is_banned; END IF;
  DELETE FROM public.runtime_errors WHERE last_seen<now()-interval '30 days';
END;
$$;
REVOKE ALL ON FUNCTION public.record_runtime_error(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_runtime_error(text,text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
