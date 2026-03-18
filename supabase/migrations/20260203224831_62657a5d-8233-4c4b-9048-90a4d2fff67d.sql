-- Update brand_plans with internal_campaign_assets for Full plans
UPDATE public.brand_plans
SET included_internal_campaign_assets = 10
WHERE code = 'STARTER_FULL';

UPDATE public.brand_plans
SET included_internal_campaign_assets = 20
WHERE code = 'GROWTH_FULL';

UPDATE public.brand_plans
SET included_internal_campaign_assets = 30
WHERE code = 'PRO_FULL';