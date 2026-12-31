-- The owner put the free plan's 2-outings-a-month limit on hold (2026-12-31).
-- Plans, trials, credits and featured placements from 202612300006 stay; only the publish check is off.
-- To turn the limit on, recreate the trigger:
--   CREATE TRIGGER billing_publication AFTER INSERT OR UPDATE OF status ON public.events
--   FOR EACH ROW EXECUTE FUNCTION public.check_publication();
BEGIN;
DROP TRIGGER IF EXISTS billing_publication ON public.events;
COMMIT;
