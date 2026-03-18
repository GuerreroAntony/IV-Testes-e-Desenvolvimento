-- Allow READ access for anon/authenticated since admin dashboard uses custom sessions (auth.uid() is null).
-- brand_clients has no secret columns so public SELECT is safe here.
-- Management (INSERT/UPDATE/DELETE) still requires is_admin check.

DROP POLICY IF EXISTS "Public read brand_clients" ON public.brand_clients;
CREATE POLICY "Public read brand_clients"
  ON public.brand_clients
  FOR SELECT
  USING (true);

-- Also ensure subscriptions are readable
DROP POLICY IF EXISTS "Public read brand_subscriptions" ON public.brand_subscriptions;
CREATE POLICY "Public read brand_subscriptions"
  ON public.brand_subscriptions
  FOR SELECT
  USING (true);
