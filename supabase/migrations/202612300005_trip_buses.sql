BEGIN;
ALTER TABLE public.roll_calls ADD COLUMN IF NOT EXISTS buses jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.trip_checkpoints ADD COLUMN IF NOT EXISTS bus_id uuid,
  ADD COLUMN IF NOT EXISTS bus_name text;

-- Remove cancelled registrations from live assignments without rewriting past stops.
CREATE OR REPLACE FUNCTION public.active_buses(fleet jsonb, roster text[])
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_set(jsonb_set(bus,'{members}',
    to_jsonb(ARRAY(SELECT id FROM jsonb_array_elements_text(bus->'members') id WHERE id=ANY(roster)))),
    '{current,present}',to_jsonb(ARRAY(SELECT id FROM jsonb_array_elements_text(bus->'current'->'present') id WHERE id=ANY(roster))))
    ORDER BY pos),'[]') FROM jsonb_array_elements(fleet) WITH ORDINALITY b(bus,pos);
$$;

-- roll_call authenticates the organizer and locks this outing for the transaction.
CREATE OR REPLACE FUNCTION public.trip_day(target_event uuid, draft jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  live jsonb := public.roll_call(target_event);
  roster text[];
  item jsonb;
  checked text[];
  title text;
  clock_time text;
  conflict boolean := false;
  result jsonb;
  fleet jsonb;
  bus jsonb;
  members text[];
  assigned text[] := '{}';
  bus_ids uuid[] := '{}';
  snapshot jsonb;
  snapshot_ids text[];
BEGIN
  SELECT array_agg(p->>'id' ORDER BY p->>'id') INTO roster FROM jsonb_array_elements(live->'people') p;
  roster := coalesce(roster,'{}');
  SELECT public.active_buses(buses,roster) INTO fleet FROM public.roll_calls WHERE event_id=target_event;
  IF draft IS NOT NULL AND (draft->>'token') IS DISTINCT FROM (live->>'revision') THEN
    conflict := (draft->>'revision') IS DISTINCT FROM (live->>'revision')
      OR ARRAY(SELECT jsonb_array_elements_text(draft->'roster') ORDER BY 1) IS DISTINCT FROM coalesce(roster,'{}');
    IF draft->'buses' IS NULL AND fleet <> '[]' THEN conflict := true; END IF;
    IF NOT conflict THEN
      fleet := coalesce(draft->'buses','[]');
      FOR bus IN SELECT value FROM jsonb_array_elements(fleet) LOOP
        members := ARRAY(SELECT jsonb_array_elements_text(bus->'members'));
        checked := ARRAY(SELECT jsonb_array_elements_text(bus->'current'->'present'));
        IF (bus->>'id') IS NULL OR (bus->>'id')::uuid = ANY(bus_ids)
          OR coalesce(length(trim(bus->>'name')),0) NOT BETWEEN 1 AND 40
          OR coalesce(length(trim(bus->'current'->>'name')),0) NOT BETWEEN 1 AND 80
          OR coalesce(bus->'current'->>'departure','') !~ '^$|^([01][0-9]|2[0-3]):[0-5][0-9]$'
          OR jsonb_typeof(bus->'members') IS DISTINCT FROM 'array'
          OR jsonb_typeof(bus->'current'->'present') IS DISTINCT FROM 'array'
          OR NOT members <@ roster OR members && assigned OR NOT checked <@ members
          OR cardinality(members) <> (SELECT count(DISTINCT x) FROM unnest(members) x)
        THEN RAISE EXCEPTION 'Invalid bus assignment'; END IF;
        assigned := assigned || members;
        bus_ids := array_append(bus_ids,(bus->>'id')::uuid);
      END LOOP;
      IF draft->'current' IS NULL OR draft->'history' IS NULL THEN RAISE EXCEPTION 'Invalid trip'; END IF;
      FOR item IN SELECT value FROM jsonb_array_elements((draft->'history') || jsonb_build_array(draft->'current')) LOOP
        checked := ARRAY(SELECT DISTINCT jsonb_array_elements_text(item->'present'));
        title := coalesce(nullif(trim(item->>'name'),''),'Étape');
        clock_time := coalesce(item->>'departure','');
        IF NOT checked <@ coalesce(roster,'{}') OR length(title)>80 OR
           (clock_time <> '' AND clock_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') THEN
          RAISE EXCEPTION 'Invalid checkpoint';
        END IF;
        IF item ? 'id' THEN
          snapshot_ids := CASE WHEN item ? 'members' THEN ARRAY(SELECT jsonb_array_elements_text(item->'members')) ELSE roster END;
          IF NOT snapshot_ids <@ roster OR NOT checked <@ snapshot_ids THEN RAISE EXCEPTION 'Invalid bus checkpoint'; END IF;
          SELECT coalesce(jsonb_agg(p),'[]') INTO snapshot FROM jsonb_array_elements(live->'people') p
            WHERE p->>'id'=ANY(snapshot_ids);
          INSERT INTO public.trip_checkpoints(event_id,id,recorded_at,stop_name,departure,people,present,bus_id,bus_name)
            VALUES (target_event,(item->>'id')::uuid,(item->>'at')::timestamptz,title,clock_time,
              snapshot,checked,(item->>'busId')::uuid,left(item->>'busName',40))
            ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
      IF checked && assigned THEN RAISE EXCEPTION 'Assigned passenger in unassigned list'; END IF;
      UPDATE public.roll_calls SET buses=fleet,revision=(draft->>'token')::uuid,present=checked,
        stop_name=title,departure=clock_time WHERE event_id=target_event;
    END IF;
  END IF;
  SELECT jsonb_build_object('buses',fleet,'revision',r.revision,'conflict',conflict,'people',live->'people',
    'current',jsonb_build_object('name',r.stop_name,'departure',r.departure,'present',ARRAY(SELECT id FROM unnest(r.present) id WHERE id=ANY(roster))),
    'history',coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'busId',h.bus_id,'busName',h.bus_name,'at',h.recorded_at,
      'name',h.stop_name,'departure',h.departure,'people',h.people,'present',h.present)
      ORDER BY h.recorded_at DESC) FROM public.trip_checkpoints h WHERE h.event_id=target_event),'[]'))
    INTO result FROM public.roll_calls r WHERE r.event_id=target_event;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.trip_day(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_day(uuid,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
