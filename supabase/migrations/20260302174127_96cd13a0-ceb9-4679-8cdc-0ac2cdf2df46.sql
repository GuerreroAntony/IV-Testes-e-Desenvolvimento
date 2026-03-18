-- Fix system_settings RLS: restrict to service_role only (no anon/authenticated)
DROP POLICY IF EXISTS "Service role full access" ON public.system_settings;

-- No policies = only service_role (which bypasses RLS) can access
-- This is the correct pattern for internal config tables