-- Zero out included_internal_campaign_assets for all plans
-- Internal assets should only come from extra_internal_assets configured by admin per subscription
UPDATE brand_plans 
SET included_internal_campaign_assets = 0 
WHERE is_active = true;

-- Add a comment explaining the logic
COMMENT ON COLUMN brand_plans.included_internal_campaign_assets IS 'Deprecated: Always 0. Use brand_subscriptions.extra_internal_assets for per-client allocation.';