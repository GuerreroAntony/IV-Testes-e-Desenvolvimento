-- Allow public SELECT on campaign_assets for admin dashboard (uses custom sessions, not Supabase Auth)
-- Write operations still require is_admin check or brand_client ownership

DROP POLICY IF EXISTS "Public read campaign_assets" ON public.campaign_assets;
CREATE POLICY "Public read campaign_assets"
  ON public.campaign_assets
  FOR SELECT
  USING (true);

-- Also ensure campaign_asset_influencers are readable
DROP POLICY IF EXISTS "Public read campaign_asset_influencers" ON public.campaign_asset_influencers;
CREATE POLICY "Public read campaign_asset_influencers"
  ON public.campaign_asset_influencers
  FOR SELECT
  USING (true);
