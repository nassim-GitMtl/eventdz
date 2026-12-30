-- Self-service account deletion and member blocking (App Store review requirements).
BEGIN;

-- These links had no delete rule, so a reviewer's account could not be removed.
DO $$
DECLARE link record;
BEGIN
  FOR link IN SELECT * FROM (VALUES
    ('payment_proofs','reviewed_by'), ('reports','reviewed_by'),
    ('checkins','checked_in_by'), ('organizer_access_requests','reviewed_by')) AS t(tab, col)
  LOOP
    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', link.tab, link.tab || '_' || link.col || '_fkey');
    EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE SET NULL',
      link.tab, link.tab || '_' || link.col || '_fkey', link.col);
  END LOOP;
END $$;

-- Deletes the caller's account and everything that belongs to it, in one transaction.
-- Returns the stored files left to remove through the Storage API (see /api/account/delete).
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  account public.profiles%ROWTYPE;
  files jsonb;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO account FROM public.profiles WHERE user_id = me FOR UPDATE;
  -- The moderation log belongs to administrators' accounts.
  IF account.role = 'admin' THEN
    RAISE EXCEPTION 'ACCOUNT_ADMIN';
  END IF;
  -- Participants learn that an outing is off before it disappears. The usual alert
  -- (notify_participants_on_change) only covers published outings, not full or closed ones.
  INSERT INTO public.notifications (user_id, type, title, body, data)
    SELECT ep.user_id, 'event_cancelled', left('Sortie annulée : ' || e.title, 140), 'L’organisateur a annulé cette sortie.', jsonb_build_object('event_id', e.id)
    FROM public.events e JOIN public.event_participants ep ON ep.event_id = e.id
    WHERE e.organizer_id = me AND e.end_date > now() AND e.status IN ('full', 'closed') AND ep.user_id <> me
      AND ep.status IN ('pending', 'waitlisted', 'approved', 'payment_pending', 'paid', 'confirmed', 'checked_in');
  UPDATE public.events SET status = 'cancelled'
    WHERE organizer_id = me AND end_date > now() AND status IN ('published', 'full', 'closed');

  SELECT coalesce(jsonb_agg(DISTINCT jsonb_build_object('bucket', o.bucket_id, 'name', o.name)), '[]'::jsonb) INTO files
    FROM storage.objects o
    WHERE (o.bucket_id IN ('avatars', 'event-images') AND (storage.foldername(o.name))[2] = me::text)
      OR (o.bucket_id = 'payment-proofs' AND (storage.foldername(o.name))[1] = me::text)
      OR (o.bucket_id = 'message-images' AND o.name IN (
        SELECT m.image_url FROM public.messages m JOIN public.chats c ON c.id = m.chat_id
          LEFT JOIN public.events e ON e.id = c.event_id
          WHERE m.image_url IS NOT NULL AND (m.sender_id = me OR e.organizer_id = me)));

  -- Cancelling first frees the seats and tells the organizers.
  IF NOT account.is_banned THEN
    UPDATE public.event_participants ep SET status = 'cancelled', updated_at = now()
      FROM public.events e WHERE e.id = ep.event_id AND ep.user_id = me AND e.end_date > now()
        AND ep.status IN ('pending', 'waitlisted', 'approved', 'payment_pending', 'paid', 'confirmed');
  END IF;

  DELETE FROM public.chats c USING public.events e WHERE e.id = c.event_id AND e.organizer_id = me;
  DELETE FROM public.publications WHERE owner_id = me;
  DELETE FROM auth.users WHERE id = me;
  RETURN files;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- Blocking: the blocker no longer sees the member's messages, in any conversation.
DROP POLICY IF EXISTS "Messages: hide blocked" ON public.messages;
CREATE POLICY "Messages: hide blocked" ON public.messages AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = auth.uid() AND b.blocked_id = sender_id));

DROP POLICY IF EXISTS "UserBlocks: own all" ON public.user_blocks;
CREATE POLICY "UserBlocks: own all" ON public.user_blocks FOR ALL TO authenticated
  USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id AND blocked_id <> blocker_id);

-- Neither side can write in a private conversation, including through the messaging functions.
CREATE OR REPLACE FUNCTION public.guard_blocked_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.chats c
    JOIN public.chat_members cm ON cm.chat_id = c.id AND cm.user_id <> NEW.sender_id
    JOIN public.user_blocks b ON (b.blocker_id = cm.user_id AND b.blocked_id = NEW.sender_id)
      OR (b.blocker_id = NEW.sender_id AND b.blocked_id = cm.user_id)
    WHERE c.id = NEW.chat_id AND c.type = 'direct') THEN
    RAISE EXCEPTION 'Vous ne pouvez pas échanger avec ce membre.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_blocked_message() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guard_blocked_message ON public.messages;
CREATE TRIGGER guard_blocked_message BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_blocked_message();

-- Same as 202612270001, without alerting members who blocked the sender.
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
      AND NOT coalesce(cm.is_muted, false) AND NOT p.is_banned
      AND NOT EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = cm.user_id AND b.blocked_id = NEW.sender_id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_chat_message() FROM PUBLIC;

-- Same as 202612300006, but the message also shows in the mobile apps, which must not point to purchases.
CREATE OR REPLACE FUNCTION public.check_publication() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE m date := date_trunc('month', now() at time zone 'Africa/Algiers')::date;
BEGIN
  IF new.status NOT IN ('pending_approval','published') OR EXISTS (SELECT FROM public.publications WHERE event_id = new.id) THEN RETURN new; END IF;
  IF tg_op = 'UPDATE' AND old.status IN ('published','full','closed','pending_approval') THEN RETURN new; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(new.organizer_id::text, 0));
  IF (SELECT count(*) FROM public.publications WHERE owner_id = new.organizer_id AND month_start = m) >= 2
    AND NOT EXISTS (SELECT FROM public.billing_orders WHERE owner_id = new.organizer_id AND starts_at <= now() AND ends_at > now() AND state = 'approved')
  THEN RAISE EXCEPTION 'Limite gratuite de 2 sorties par mois atteinte.'; END IF;
  INSERT INTO public.publications VALUES (new.id, new.organizer_id, m);
  RETURN new;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
