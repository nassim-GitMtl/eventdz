BEGIN;
-- Independent versions let two delegates count different buses concurrently.
ALTER TABLE public.roll_calls ADD COLUMN IF NOT EXISTS bus_versions jsonb NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.validate_bus_leads()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  bus jsonb;
  previous jsonb;
  lead_id text;
  versions jsonb := '{}';
  cleaned jsonb := '[]';
BEGIN
  FOR bus IN SELECT value FROM jsonb_array_elements(NEW.buses) LOOP
    SELECT value INTO previous FROM jsonb_array_elements(OLD.buses) WHERE value->>'id'=bus->>'id';
    lead_id := bus->>'lead';
    IF lead_id IS NOT NULL AND (NOT (bus->'members' ? lead_id) OR NOT EXISTS (
      SELECT FROM public.event_participants ep JOIN public.profiles p ON p.user_id=ep.user_id
      WHERE ep.event_id=NEW.event_id AND ep.roster_id::text || ':1'=lead_id
        AND NOT p.is_banned AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in')
    )) THEN
      IF previous->>'lead' IS DISTINCT FROM lead_id THEN RAISE EXCEPTION 'Invalid bus lead'; END IF;
      bus := bus - 'lead';
    END IF;
    cleaned := cleaned || jsonb_build_array(bus);
    versions := versions || jsonb_build_object(bus->>'id',CASE
      WHEN previous=bus THEN coalesce(OLD.bus_versions->>(bus->>'id'),OLD.revision::text)
      ELSE NEW.revision::text END);
  END LOOP;
  NEW.bus_versions := versions;
  NEW.buses := cleaned;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_bus_leads() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS validate_bus_leads ON public.roll_calls;
CREATE TRIGGER validate_bus_leads BEFORE UPDATE OF buses ON public.roll_calls
  FOR EACH ROW EXECUTE FUNCTION public.validate_bus_leads();

-- The primary registration identifies the account. Shared names, child records and
-- externally supplied user IDs never grant access.
CREATE OR REPLACE FUNCTION public.my_trip_bus(target_event uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id',b->>'id','name',b->>'name')
  FROM public.roll_calls r CROSS JOIN LATERAL jsonb_array_elements(r.buses) b
  JOIN public.event_participants ep ON ep.roster_id::text || ':1' = b->>'lead'
  JOIN public.profiles p ON p.user_id=ep.user_id
  WHERE ep.user_id=auth.uid() AND NOT p.is_banned AND r.event_id=target_event AND ep.event_id=target_event
    AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in')
    AND b->'members' ? (b->>'lead') LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.bus_checklist(target_event uuid, target_bus uuid, draft jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.roll_calls;
  bus jsonb;
  idx int;
  people jsonb;
  roster text[];
  version text;
  conflict boolean := false;
  item jsonb;
  checked text[];
  title text;
  clock_time text;
  current_stop jsonb;
BEGIN
  IF auth.uid() IS NULL OR public.my_trip_bus(target_event)->>'id' IS DISTINCT FROM target_bus::text OR target_bus IS NULL THEN
    RAISE EXCEPTION 'Bus access revoked' USING ERRCODE='42501';
  END IF;
  SELECT * INTO r FROM public.roll_calls WHERE event_id=target_event FOR UPDATE;
  SELECT b,pos-1 INTO bus,idx FROM jsonb_array_elements(r.buses) WITH ORDINALITY x(b,pos)
    WHERE b->>'id'=target_bus::text AND b->'members' ? (b->>'lead')
      AND EXISTS (SELECT FROM public.event_participants ep JOIN public.profiles p ON ep.user_id=p.user_id
        WHERE ep.event_id=target_event AND ep.user_id=auth.uid() AND NOT p.is_banned
        AND ep.roster_id::text || ':1'=b->>'lead'
        AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in'));
  IF NOT FOUND THEN RAISE EXCEPTION 'Bus access revoked' USING ERRCODE='42501'; END IF;
  SELECT jsonb_agg(jsonb_build_object('id',ep.roster_id::text || ':' || g.pos,'name',g.label,
    'withName',CASE WHEN g.pos>1 AND bus->'members' ? (ep.roster_id::text || ':1') THEN p.full_name END)
    ORDER BY ep.id,g.pos) INTO people
  FROM public.event_participants ep JOIN public.profiles p ON ep.user_id=p.user_id
    CROSS JOIN LATERAL unnest(array_prepend(coalesce(p.full_name,'Participant'),ep.companions)) WITH ORDINALITY g(label,pos)
  WHERE ep.event_id=target_event AND ep.status IN ('approved','payment_pending','paid','confirmed','checked_in')
    AND bus->'members' ? (ep.roster_id::text || ':' || g.pos);
  roster := ARRAY(SELECT p->>'id' FROM jsonb_array_elements(people) p ORDER BY 1);
  version := coalesce(r.bus_versions->>target_bus::text,r.revision::text);
  current_stop := bus->'current';
  IF draft IS NOT NULL AND (draft->>'token') IS DISTINCT FROM version THEN
    conflict := (draft->>'revision') IS DISTINCT FROM version
      OR roster IS DISTINCT FROM ARRAY(SELECT jsonb_array_elements_text(draft->'roster') ORDER BY 1);
    IF NOT conflict THEN
      IF jsonb_typeof(draft->'history') IS DISTINCT FROM 'array' OR jsonb_typeof(draft->'current') IS DISTINCT FROM 'object'
        OR draft->>'token' IS NULL OR draft->'current' ? 'id' OR coalesce(draft->'buses','[]') <> '[]'
        THEN RAISE EXCEPTION 'Invalid bus draft'; END IF;
      FOR item IN SELECT value FROM jsonb_array_elements((draft->'history') || jsonb_build_array(draft->'current')) LOOP
        checked := ARRAY(SELECT DISTINCT jsonb_array_elements_text(item->'present'));
        title := trim(item->>'name');
        clock_time := coalesce(item->>'departure','');
        IF jsonb_typeof(item->'present') IS DISTINCT FROM 'array' OR NOT checked <@ roster
          OR coalesce(length(title),0) NOT BETWEEN 1 AND 80
          OR clock_time !~ '^$|^([01][0-9]|2[0-3]):[0-5][0-9]$'
          THEN RAISE EXCEPTION 'Invalid bus checklist'; END IF;
        IF item ? 'id' THEN
          INSERT INTO public.trip_checkpoints(event_id,id,recorded_at,stop_name,departure,people,present,bus_id,bus_name)
          VALUES(target_event,(item->>'id')::uuid,(item->>'at')::timestamptz,title,clock_time,people,checked,target_bus,bus->>'name')
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
      current_stop := jsonb_build_object('name',title,'departure',clock_time,'present',checked);
      UPDATE public.roll_calls SET buses=jsonb_set(buses,ARRAY[idx::text,'current'],current_stop),
        revision=gen_random_uuid() WHERE event_id=target_event RETURNING * INTO r;
      -- Retrying after a lost response must not archive the same stop twice.
      version := (draft->>'token')::uuid::text;
      UPDATE public.roll_calls SET bus_versions=jsonb_set(bus_versions,ARRAY[target_bus::text],to_jsonb(version))
        WHERE event_id=target_event;
    END IF;
  END IF;
  RETURN jsonb_build_object('revision',version,'conflict',conflict,'current',current_stop,
    'people',people,'buses','[]'::jsonb,'history','[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.my_trip_bus(uuid), public.bus_checklist(uuid,uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_trip_bus(uuid), public.bus_checklist(uuid,uuid,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
