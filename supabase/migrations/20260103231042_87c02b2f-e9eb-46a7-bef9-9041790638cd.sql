-- Add campaign cadence fields
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS posts_per_influencer integer NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS reels_per_influencer integer NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS stories_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS stories_per_influencer integer NOT NULL DEFAULT 2,
ADD COLUMN IF NOT EXISTS publish_frequency text NOT NULL DEFAULT 'campaign_period',
ADD COLUMN IF NOT EXISTS publish_days text[] DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.campaigns.posts_per_influencer IS 'Number of feed posts per influencer for this campaign';
COMMENT ON COLUMN public.campaigns.reels_per_influencer IS 'Number of reels per influencer for this campaign';
COMMENT ON COLUMN public.campaigns.stories_enabled IS 'Whether stories are enabled for this campaign';
COMMENT ON COLUMN public.campaigns.stories_per_influencer IS 'Number of stories per influencer for this campaign';
COMMENT ON COLUMN public.campaigns.publish_frequency IS 'Publishing frequency: daily, alternate, specific_days, campaign_period';
COMMENT ON COLUMN public.campaigns.publish_days IS 'Specific days for publishing when frequency is specific_days';