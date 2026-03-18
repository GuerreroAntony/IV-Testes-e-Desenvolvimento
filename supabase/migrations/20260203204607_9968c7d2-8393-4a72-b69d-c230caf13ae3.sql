-- Create junction table for campaign asset influencers (collab support)
CREATE TABLE public.campaign_asset_influencers (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_asset_id uuid NOT NULL REFERENCES public.campaign_assets(id) ON DELETE CASCADE,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  action_instruction text,
  expression_instruction text,
  display_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(campaign_asset_id, influencer_id)
);

-- Enable RLS
ALTER TABLE public.campaign_asset_influencers ENABLE ROW LEVEL SECURITY;

-- Policies for brand clients (can view their own assets)
CREATE POLICY "Brand clients can view their asset influencers"
ON public.campaign_asset_influencers FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.campaign_assets ca
    JOIN public.brand_clients bc ON ca.brand_client_id = bc.id
    WHERE ca.id = campaign_asset_id
    AND bc.user_id = auth.uid()
  )
);

-- Admins full access
CREATE POLICY "Admins full access to asset influencers"
ON public.campaign_asset_influencers FOR ALL
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- Service role bypass (for edge functions)
CREATE POLICY "Service role bypass asset influencers"
ON public.campaign_asset_influencers FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Migrate existing data: copy influencer_id from campaign_assets to junction table
INSERT INTO public.campaign_asset_influencers (campaign_asset_id, influencer_id, display_order)
SELECT id, influencer_id, 0
FROM public.campaign_assets
WHERE influencer_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- Add comment
COMMENT ON TABLE public.campaign_asset_influencers IS 'Junction table for collab assets with multiple influencers';