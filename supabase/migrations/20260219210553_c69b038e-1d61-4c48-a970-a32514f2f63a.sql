
-- Create content_item_metrics table for post-level analytics per published content
CREATE TABLE IF NOT EXISTS public.content_item_metrics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content_item_id UUID NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  platform TEXT NOT NULL DEFAULT 'instagram',
  shareboost_profile_id TEXT,
  shareboost_post_ref TEXT,
  published_at TIMESTAMPTZ,
  reach INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  engagement_rate NUMERIC(6,2) NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'shareboost_statistics',
  UNIQUE (content_item_id, platform)
);

-- Enable RLS
ALTER TABLE public.content_item_metrics ENABLE ROW LEVEL SECURITY;

-- Admin can do everything
CREATE POLICY "Admins manage content_item_metrics"
ON public.content_item_metrics
FOR ALL
USING (true)
WITH CHECK (true);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_content_item_metrics_content_item_id ON public.content_item_metrics(content_item_id);
CREATE INDEX IF NOT EXISTS idx_content_item_metrics_profile_ref ON public.content_item_metrics(shareboost_profile_id, shareboost_post_ref);

-- Also add post_fingerprint column to publish_jobs if not exists
ALTER TABLE public.publish_jobs 
ADD COLUMN IF NOT EXISTS post_fingerprint TEXT;

-- Add LC post external ref
ALTER TABLE public.publish_jobs
ADD COLUMN IF NOT EXISTS lc_post_id TEXT;
