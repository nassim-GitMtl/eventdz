BEGIN;
-- Only return the caller's own registration and its companion slots.
CREATE OR REPLACE FUNCTION public.my_bus_assignments(target_event uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'position',g.pos,'name',g.label,'busId',bus->>'id','busName',bus->>'name',
    'leadId',lead.roster_id,'leadName',lead.full_name,'isLead',coalesce(lead.user_id=auth.uid(),false)
  ) ORDER BY g.pos),'[]')
  FROM public.event_participants ep
  JOIN public.profiles me ON me.user_id=ep.user_id AND NOT me.is_banned
  JOIN public.roll_calls r ON r.event_id=ep.event_id AND jsonb_array_length(r.buses)>0
  CROSS JOIN LATERAL unnest(array_prepend(coalesce(me.full_name,'Participant'),ep.companions))
    WITH ORDINALITY g(label,pos)
  LEFT JOIN LATERAL jsonb_array_elements(r.buses) bus
    ON bus->'members' ? (ep.roster_id::text || ':' || g.pos)
  LEFT JOIN LATERAL (
    SELECT l.roster_id,l.user_id,coalesce(p.full_name,'Co-organisateur') AS full_name
    FROM public.event_participants l JOIN public.profiles p ON p.user_id=l.user_id AND NOT p.is_banned
    WHERE l.event_id=ep.event_id AND l.roster_id::text || ':1'=bus->>'lead'
      AND bus->'members' ? (bus->>'lead')
      AND l.status IN ('approved','payment_pending','paid','confirmed','checked_in')
  ) lead ON true
  WHERE ep.user_id=auth.uid() AND ep.event_id=target_event
    AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in');
$$;

-- Reuse the same two-member thread for both authorized entry points.
CREATE OR REPLACE FUNCTION public.deliver_trip_message(recipient uuid, body_text text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  sender uuid := auth.uid();
  thread uuid;
BEGIN
  IF sender IS NULL OR recipient IS NULL OR sender=recipient THEN RAISE EXCEPTION 'Invalid recipient'; END IF;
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
REVOKE ALL ON FUNCTION public.deliver_trip_message(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.message_participant(registration uuid, body_text text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  recipient uuid;
BEGIN
  SELECT ep.user_id INTO recipient FROM public.event_participants ep
    JOIN public.events e ON e.id = ep.event_id
    WHERE ep.id = registration AND e.organizer_id = auth.uid() AND public.is_organizer_or_admin();
  IF recipient IS NULL OR recipient = auth.uid() THEN RAISE EXCEPTION 'Organizer required'; END IF;
  RETURN public.deliver_trip_message(recipient,body_text);
END;
$$;

CREATE OR REPLACE FUNCTION public.message_bus_lead(target_event uuid,target_bus uuid,expected_lead uuid,body_text text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  recipient uuid;
BEGIN
  -- Reject a stale composer rather than redirecting the message to a new lead.
  PERFORM 1 FROM public.roll_calls WHERE event_id=target_event FOR SHARE;
  SELECT ep.user_id INTO recipient FROM public.event_participants ep
    WHERE ep.event_id=target_event AND ep.roster_id=expected_lead
      AND public.my_bus_assignments(target_event) @> jsonb_build_array(
        jsonb_build_object('busId',target_bus,'leadId',expected_lead,'isLead',false));
  IF recipient IS NULL THEN RAISE EXCEPTION 'Bus assignment changed' USING ERRCODE='42501'; END IF;
  RETURN public.deliver_trip_message(recipient,body_text);
END;
$$;
REVOKE ALL ON FUNCTION public.my_bus_assignments(uuid),public.message_bus_lead(uuid,uuid,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_bus_assignments(uuid),public.message_bus_lead(uuid,uuid,uuid,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
