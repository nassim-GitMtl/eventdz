BEGIN;

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS social_links text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.valid_event_social_links(links text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT links IS NOT NULL AND cardinality(links) <= 3 AND NOT EXISTS (
    SELECT 1 FROM unnest(links) AS link
    WHERE link IS NULL OR length(link) > 500 OR link !~
      '^https://([a-zA-Z0-9-]+\.)*(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|youtu\.be|x\.com|twitter\.com|linkedin\.com|wa\.me|whatsapp\.com|t\.me)(/[^[:space:]]*)?$'
  );
$$;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_social_links_valid;
ALTER TABLE public.events ADD CONSTRAINT events_social_links_valid CHECK (public.valid_event_social_links(social_links));

CREATE OR REPLACE FUNCTION public.require_event_cover()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE photos integer; covers integer;
BEGIN
  IF NEW.status NOT IN ('pending_approval', 'published') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  END IF;
  SELECT count(*), count(*) FILTER (WHERE is_cover) INTO photos, covers
    FROM public.event_images WHERE event_id = NEW.id;
  IF photos NOT BETWEEN 1 AND 3 OR covers <> 1 THEN
    RAISE EXCEPTION 'Ajoutez une photo principale et au maximum deux photos supplémentaires avant de soumettre.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS require_event_cover ON public.events;
CREATE TRIGGER require_event_cover BEFORE INSERT OR UPDATE OF status ON public.events
FOR EACH ROW EXECUTE FUNCTION public.require_event_cover();

CREATE OR REPLACE FUNCTION public.limit_event_photos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE photo_count integer;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.event_id IS DISTINCT FROM OLD.event_id THEN
    RAISE EXCEPTION 'Les photos ne peuvent pas être déplacées vers un autre événement.';
  END IF;
  -- Serialize inserts for the same event so concurrent uploads cannot exceed three.
  PERFORM 1 FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  SELECT count(*) INTO photo_count FROM public.event_images
    WHERE event_id = NEW.event_id AND id IS DISTINCT FROM NEW.id;
  IF photo_count >= 3 THEN RAISE EXCEPTION 'Trois photos maximum par événement.'; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS limit_event_photos ON public.event_images;
CREATE TRIGGER limit_event_photos BEFORE INSERT OR UPDATE ON public.event_images
FOR EACH ROW EXECUTE FUNCTION public.limit_event_photos();

CREATE OR REPLACE FUNCTION public.preserve_submitted_event_cover()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE target uuid; event_status text; photos integer; covers integer;
BEGIN
  target := OLD.event_id;
  SELECT status INTO event_status FROM public.events WHERE id = target FOR UPDATE;
  IF event_status IN ('pending_approval', 'published') THEN
    SELECT count(*), count(*) FILTER (WHERE is_cover) INTO photos, covers
      FROM public.event_images WHERE event_id = target;
    IF photos NOT BETWEEN 1 AND 3 OR covers <> 1 THEN
      RAISE EXCEPTION 'Repassez en brouillon avant de remplacer la photo principale.';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS preserve_submitted_event_cover ON public.event_images;
CREATE TRIGGER preserve_submitted_event_cover AFTER DELETE OR UPDATE ON public.event_images
FOR EACH ROW EXECUTE FUNCTION public.preserve_submitted_event_cover();

COMMIT;
