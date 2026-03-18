-- Allow INSERT on brand_clients for admin dashboard (uses custom sessions, not Supabase Auth)
DROP POLICY IF EXISTS "Public insert brand_clients" ON public.brand_clients;
CREATE POLICY "Public insert brand_clients"
  ON public.brand_clients
  FOR INSERT
  WITH CHECK (true);

-- Also allow UPDATE for editing clients
DROP POLICY IF EXISTS "Public update brand_clients" ON public.brand_clients;
CREATE POLICY "Public update brand_clients"
  ON public.brand_clients
  FOR UPDATE
  USING (true)
  WITH CHECK (true);