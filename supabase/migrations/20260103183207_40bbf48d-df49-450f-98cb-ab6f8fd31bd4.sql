-- Create campaign_metrics table to store aggregated metrics per campaign
CREATE TABLE public.campaign_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  influencer_id uuid REFERENCES public.influencers(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'instagram',
  
  -- Content metrics
  content_generated integer DEFAULT 0,
  content_published integer DEFAULT 0,
  posts_published integer DEFAULT 0,
  reels_published integer DEFAULT 0,
  stories_published integer DEFAULT 0,
  
  -- Engagement metrics
  impressions bigint DEFAULT 0,
  reach bigint DEFAULT 0,
  likes bigint DEFAULT 0,
  comments bigint DEFAULT 0,
  shares bigint DEFAULT 0,
  saves bigint DEFAULT 0,
  
  -- Calculated metrics
  engagement_rate numeric(5,2) DEFAULT 0,
  
  -- Timestamps
  period_start timestamp with time zone,
  period_end timestamp with time zone,
  last_synced_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  
  -- Unique constraint for campaign + influencer + platform
  UNIQUE(campaign_id, influencer_id, platform)
);

-- Enable RLS
ALTER TABLE public.campaign_metrics ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Public read access for campaign_metrics" 
ON public.campaign_metrics 
FOR SELECT 
USING (true);

CREATE POLICY "Public insert access for campaign_metrics" 
ON public.campaign_metrics 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Public update access for campaign_metrics" 
ON public.campaign_metrics 
FOR UPDATE 
USING (true);

CREATE POLICY "Public delete access for campaign_metrics" 
ON public.campaign_metrics 
FOR DELETE 
USING (true);

-- Add trigger for updated_at
CREATE TRIGGER update_campaign_metrics_updated_at
BEFORE UPDATE ON public.campaign_metrics
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster queries
CREATE INDEX idx_campaign_metrics_campaign_id ON public.campaign_metrics(campaign_id);
CREATE INDEX idx_campaign_metrics_influencer_id ON public.campaign_metrics(influencer_id);