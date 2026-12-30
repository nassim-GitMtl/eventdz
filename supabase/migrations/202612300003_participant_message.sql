BEGIN;
CREATE OR REPLACE FUNCTION public.message_participant(registration uuid, body_text text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  sender uuid := auth.uid();
  recipient uuid;
  thread uuid;
BEGIN
  SELECT ep.user_id INTO recipient FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    WHERE ep.id = registration AND e.organizer_id = sender AND public.is_organizer_or_admin();
  IF recipient IS NULL OR recipient = sender THEN RAISE EXCEPTION 'Organizer required'; END IF;
  IF body_text IS NULL OR body_text !~ '[^[:space:]]' OR length(body_text) > 4000 THEN
    RAISE EXCEPTION 'Invalid message';
  END IF;
  -- Serialize first messages between the same two accounts, even across outings.
  PERFORM pg_advisory_xact_lock(hashtextextended(least(sender,recipient)::text || greatest(sender,recipient)::text,0));
  SELECT c.id INTO thread FROM public.chats c
    JOIN public.chat_members a ON a.chat_id = c.id AND a.user_id = sender
    JOIN public.chat_members b ON b.chat_id = c.id AND b.user_id = recipient
    WHERE c.type = 'direct' AND c.event_id IS NULL
      AND NOT EXISTS (SELECT FROM public.chat_members m WHERE m.chat_id = c.id AND m.user_id NOT IN (sender, recipient))
    ORDER BY c.created_at LIMIT 1;
  IF thread IS NULL THEN
    INSERT INTO public.chats(type) VALUES ('direct') RETURNING id INTO thread;
    INSERT INTO public.chat_members(chat_id,user_id) VALUES (thread,sender),(thread,recipient);
  END IF;
  INSERT INTO public.messages(chat_id,sender_id,content) VALUES (thread,sender,trim(body_text));
  RETURN thread;
END;
$$;
REVOKE ALL ON FUNCTION public.message_participant(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.message_participant(uuid,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
