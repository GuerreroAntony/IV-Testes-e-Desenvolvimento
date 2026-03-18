-- Add simulated metrics configuration to settings
ALTER TABLE public.settings 
ADD COLUMN IF NOT EXISTS sim_metrics_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS sim_metrics_speed text NOT NULL DEFAULT 'demo';

-- Create the influencer_metrics_sim table
CREATE TABLE IF NOT EXISTS public.influencer_metrics_sim (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE UNIQUE,
  followers_count bigint NOT NULL DEFAULT 0,
  following_count bigint NOT NULL DEFAULT 0,
  posts_count integer NOT NULL DEFAULT 0,
  reach_7d bigint NOT NULL DEFAULT 0,
  impressions_7d bigint NOT NULL DEFAULT 0,
  profile_visits_7d bigint NOT NULL DEFAULT 0,
  saves_7d bigint NOT NULL DEFAULT 0,
  shares_7d bigint NOT NULL DEFAULT 0,
  comments_7d bigint NOT NULL DEFAULT 0,
  likes_7d bigint NOT NULL DEFAULT 0,
  engagement_rate real NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'micro',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_metrics_sim_influencer ON public.influencer_metrics_sim(influencer_id);
CREATE INDEX IF NOT EXISTS idx_metrics_sim_updated ON public.influencer_metrics_sim(updated_at);

-- Enable RLS
ALTER TABLE public.influencer_metrics_sim ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Public read access for influencer_metrics_sim"
ON public.influencer_metrics_sim
FOR SELECT
USING (true);

CREATE POLICY "Public insert access for influencer_metrics_sim"
ON public.influencer_metrics_sim
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public update access for influencer_metrics_sim"
ON public.influencer_metrics_sim
FOR UPDATE
USING (true);

CREATE POLICY "Public delete access for influencer_metrics_sim"
ON public.influencer_metrics_sim
FOR DELETE
USING (true);

-- Create view for easy access with influencer data
CREATE OR REPLACE VIEW public.influencer_metrics_current AS
SELECT 
  i.id as influencer_id,
  i.name,
  i.handle,
  i.niche,
  i.status,
  i.profile_photo_url,
  i.language,
  COALESCE(m.followers_count, 0) as followers_count,
  COALESCE(m.following_count, 0) as following_count,
  COALESCE(m.posts_count, 0) as posts_count,
  COALESCE(m.reach_7d, 0) as reach_7d,
  COALESCE(m.impressions_7d, 0) as impressions_7d,
  COALESCE(m.profile_visits_7d, 0) as profile_visits_7d,
  COALESCE(m.saves_7d, 0) as saves_7d,
  COALESCE(m.shares_7d, 0) as shares_7d,
  COALESCE(m.comments_7d, 0) as comments_7d,
  COALESCE(m.likes_7d, 0) as likes_7d,
  COALESCE(m.engagement_rate, 0) as engagement_rate,
  COALESCE(m.tier, 'micro') as tier,
  m.updated_at as metrics_updated_at
FROM public.influencers i
LEFT JOIN public.influencer_metrics_sim m ON i.id = m.influencer_id
WHERE i.status = 'Active' AND i.deleted_at IS NULL;

-- Enable realtime for the metrics table
ALTER PUBLICATION supabase_realtime ADD TABLE public.influencer_metrics_sim;