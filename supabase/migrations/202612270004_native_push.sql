BEGIN;

-- ── Push to the iPhone app ────────────────────────────────────────────────
-- The app hands the web page its APNs device token; the worker delivers to it
-- next to the browser push subscriptions. A device belongs to whoever is
-- signed in on it last.
CREATE TABLE IF NOT EXISTS public.native_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (token ~ '^[0-9a-f]{64,200}$'),
  platform text NOT NULL DEFAULT 'ios' CHECK (platform IN ('ios')),
  environment text NOT NULL DEFAULT 'production' CHECK (environment IN ('production', 'sandbox')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS native_push_tokens_user_idx ON public.native_push_tokens (user_id);
ALTER TABLE public.native_push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.native_push_tokens FROM anon, authenticated;
GRANT SELECT ON public.native_push_tokens TO authenticated;
GRANT ALL ON public.native_push_tokens TO service_role;
DROP POLICY IF EXISTS "Native push: own read" ON public.native_push_tokens;
CREATE POLICY "Native push: own read" ON public.native_push_tokens FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.register_native_push_token(device_token text, apns_environment text DEFAULT 'production')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND NOT is_banned) THEN RAISE EXCEPTION 'Active account required'; END IF;
  IF (SELECT count(*) FROM public.native_push_tokens WHERE user_id = auth.uid() AND token <> lower(device_token)) >= 10 THEN
    RAISE EXCEPTION 'Device limit reached';
  END IF;
  INSERT INTO public.native_push_tokens (user_id, token, environment)
    VALUES (auth.uid(), lower(device_token), CASE WHEN apns_environment = 'sandbox' THEN 'sandbox' ELSE 'production' END)
    ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, environment = EXCLUDED.environment, last_seen_at = now();
  INSERT INTO public.notification_preferences (user_id, push_enabled) VALUES (auth.uid(), true)
    ON CONFLICT (user_id) DO UPDATE SET push_enabled = true;
END;
$$;
REVOKE ALL ON FUNCTION public.register_native_push_token(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_native_push_token(text, text) TO authenticated;

-- Signing out or switching the setting off: the device stops receiving this account's alerts.
CREATE OR REPLACE FUNCTION public.unregister_native_push_token(device_token text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.native_push_tokens WHERE token = lower(device_token) AND user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.unregister_native_push_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unregister_native_push_token(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
