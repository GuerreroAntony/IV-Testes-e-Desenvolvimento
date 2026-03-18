-- Create a view to summarize user assets (influencers and campaigns)
-- This helps determine what the user owns for the unified /account page

CREATE OR REPLACE VIEW public.user_assets_summary AS
SELECT 
  COALESCE(i.user_id, c.user_id) as user_id,
  COALESCE(i.influencers_count, 0) as influencers_count,
  COALESCE(c.campaigns_count, 0) as campaigns_count,
  COALESCE(i.influencers_count, 0) > 0 as has_influencers,
  COALESCE(c.campaigns_count, 0) > 0 as has_campaigns,
  c.last_campaign_created_at,
  i.last_influencer_created_at
FROM (
  SELECT 
    created_by as user_id,
    COUNT(*) as influencers_count,
    MAX(created_at) as last_influencer_created_at
  FROM public.influencers
  WHERE created_by IS NOT NULL 
    AND deleted_at IS NULL
    AND owner_type = 'user_created'
  GROUP BY created_by
) i
FULL OUTER JOIN (
  SELECT 
    b2c_user_id as user_id,
    COUNT(*) as campaigns_count,
    MAX(created_at) as last_campaign_created_at
  FROM public.campaigns
  WHERE b2c_user_id IS NOT NULL
    AND campaign_type = 'B2C'
  GROUP BY b2c_user_id
) c ON i.user_id = c.user_id;

-- Add comment for documentation
COMMENT ON VIEW public.user_assets_summary IS 'Summary of user-owned assets (influencers and campaigns) for the unified account dashboard';