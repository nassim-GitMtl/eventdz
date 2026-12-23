BEGIN;

-- Organizers hear about new registrations as they happen: join requests to
-- review, direct registrations, waitlist entries and members coming back
-- after cancelling. The link opens the event's participants in the dashboard.
CREATE OR REPLACE FUNCTION public.notify_organizer_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  e public.events%ROWTYPE;
  member text;
  heading text;
  message text;
BEGIN
  IF TG_OP = 'UPDATE' AND NOT (OLD.status = 'cancelled' AND NEW.status IN ('pending', 'approved', 'waitlisted')) THEN
    RETURN NEW;
  END IF;
  IF NEW.status NOT IN ('pending', 'approved', 'waitlisted') THEN RETURN NEW; END IF;
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id;
  IF NOT FOUND OR e.organizer_id = NEW.user_id THEN RETURN NEW; END IF;
  SELECT coalesce(nullif(trim(p.full_name), ''), 'Un membre') INTO member FROM public.profiles p WHERE p.user_id = NEW.user_id;
  member := coalesce(member, 'Un membre');
  heading := CASE NEW.status
    WHEN 'pending' THEN 'Nouvelle demande à examiner'
    WHEN 'waitlisted' THEN 'Inscription en liste d’attente'
    ELSE 'Nouvelle inscription' END;
  message := left(member || CASE NEW.status
    WHEN 'pending' THEN ' demande à rejoindre « '
    WHEN 'waitlisted' THEN ' attend une place pour « '
    ELSE ' participe à « ' END || e.title || ' ».'
    || CASE WHEN nullif(trim(NEW.notes), '') IS NOT NULL THEN ' Message : ' || trim(NEW.notes) ELSE '' END, 300);
  INSERT INTO public.notifications (user_id, type, title, body, data)
    VALUES (e.organizer_id, 'registration_received', heading, message,
      jsonb_build_object('event_id', e.id, 'participant_id', NEW.id, 'manage', true));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_organizer_registration() FROM PUBLIC;
DROP TRIGGER IF EXISTS notify_organizer_registration ON public.event_participants;
CREATE TRIGGER notify_organizer_registration AFTER INSERT OR UPDATE OF status ON public.event_participants
  FOR EACH ROW EXECUTE FUNCTION public.notify_organizer_registration();

NOTIFY pgrst, 'reload schema';
COMMIT;
