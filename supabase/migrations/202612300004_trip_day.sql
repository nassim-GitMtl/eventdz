BEGIN;
ALTER TABLE public.roll_calls ADD COLUMN IF NOT EXISTS stop_name text NOT NULL DEFAULT 'Départ',
  ADD COLUMN IF NOT EXISTS departure text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS public.trip_checkpoints (
  event_id uuid REFERENCES public.events ON DELETE CASCADE,
  id uuid NOT NULL,
  recorded_at timestamptz NOT NULL,
  stop_name text NOT NULL,
  departure text NOT NULL,
  people jsonb NOT NULL,
  present text[] NOT NULL,
  PRIMARY KEY(event_id,id)
);
ALTER TABLE public.trip_checkpoints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_checkpoints FROM PUBLIC, anon, authenticated;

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
BEGIN
  SELECT array_agg(p->>'id' ORDER BY p->>'id') INTO roster FROM jsonb_array_elements(live->'people') p;
  IF draft IS NOT NULL AND (draft->>'token') IS DISTINCT FROM (live->>'revision') THEN
    conflict := (draft->>'revision') IS DISTINCT FROM (live->>'revision')
      OR ARRAY(SELECT jsonb_array_elements_text(draft->'roster') ORDER BY 1) IS DISTINCT FROM coalesce(roster,'{}');
    IF NOT conflict THEN
      FOR item IN SELECT value FROM jsonb_array_elements((draft->'history') || jsonb_build_array(draft->'current')) LOOP
        checked := ARRAY(SELECT DISTINCT jsonb_array_elements_text(item->'present'));
        title := coalesce(nullif(trim(item->>'name'),''),'Étape');
        clock_time := coalesce(item->>'departure','');
        IF NOT checked <@ coalesce(roster,'{}') OR length(title)>80 OR
           (clock_time <> '' AND clock_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') THEN
          RAISE EXCEPTION 'Invalid checkpoint';
        END IF;
        IF item ? 'id' THEN
          INSERT INTO public.trip_checkpoints VALUES (target_event,(item->>'id')::uuid,
            (item->>'at')::timestamptz,title,clock_time,live->'people',checked)
            ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
      UPDATE public.roll_calls SET revision=(draft->>'token')::uuid,present=checked,
        stop_name=title,departure=clock_time WHERE event_id=target_event;
    END IF;
  END IF;
  SELECT jsonb_build_object('revision',r.revision,'conflict',conflict,'people',live->'people',
    'current',jsonb_build_object('name',r.stop_name,'departure',r.departure,'present',r.present),
    'history',coalesce((SELECT jsonb_agg(jsonb_build_object('id',h.id,'at',h.recorded_at,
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
