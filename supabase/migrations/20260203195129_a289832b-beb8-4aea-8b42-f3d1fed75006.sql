-- Drop the existing format check constraint and recreate with correct values
ALTER TABLE public.campaign_assets DROP CONSTRAINT IF EXISTS campaign_assets_format_check;

-- Add the updated check constraint with all valid format values
ALTER TABLE public.campaign_assets ADD CONSTRAINT campaign_assets_format_check 
CHECK (format IN ('feed_1_1', 'feed_4_5', 'story', 'reels', 'feed', 'reel'));