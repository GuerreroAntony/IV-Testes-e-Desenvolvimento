-- Allow INSERT on brand_subscriptions for admin dashboard
DROP POLICY IF EXISTS "Public insert brand_subscriptions" ON public.brand_subscriptions;
CREATE POLICY "Public insert brand_subscriptions"
  ON public.brand_subscriptions
  FOR INSERT
  WITH CHECK (true);

-- Allow UPDATE on brand_subscriptions
DROP POLICY IF EXISTS "Public update brand_subscriptions" ON public.brand_subscriptions;
CREATE POLICY "Public update brand_subscriptions"
  ON public.brand_subscriptions
  FOR UPDATE
  USING (true)
  WITH CHECK (true);