BEGIN;

-- A member may change personal preferences, never move their membership to another room.
REVOKE UPDATE ON public.chat_members FROM authenticated;
GRANT UPDATE (last_read_at, is_muted) ON public.chat_members TO authenticated;

CREATE INDEX IF NOT EXISTS messages_chat_cursor_idx ON public.messages (chat_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS notifications_user_cursor_idx ON public.notifications (user_id, created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.notify_chat_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  sender_name text;
BEGIN
  IF NEW.is_system_message THEN RETURN NEW; END IF;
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
DROP TRIGGER IF EXISTS notify_chat_message ON public.messages;
CREATE TRIGGER notify_chat_message AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_chat_message();

NOTIFY pgrst, 'reload schema';
COMMIT;
