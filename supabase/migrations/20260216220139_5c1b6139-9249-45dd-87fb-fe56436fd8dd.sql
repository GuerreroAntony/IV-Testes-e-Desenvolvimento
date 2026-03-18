
-- Phase 2.5: Add hardening columns to publish_jobs
ALTER TABLE public.publish_jobs 
  ADD COLUMN IF NOT EXISTS error_code text,
  ADD COLUMN IF NOT EXISTS error_response_summary text,
  ADD COLUMN IF NOT EXISTS last_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS next_poll_at timestamptz,
  ADD COLUMN IF NOT EXISTS target_platform text DEFAULT 'instagram';

-- Phase 3: Content Queue
CREATE TABLE public.content_queue (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'shareboost',
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('waiting_approval','ready','queued','publishing','published','failed','paused')),
  scheduled_for timestamptz,
  priority int NOT NULL DEFAULT 0,
  publish_job_id uuid REFERENCES public.publish_jobs(id),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(content_item_id, platform)
);

ALTER TABLE public.content_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service role full access on content_queue" ON public.content_queue
  FOR ALL USING (true) WITH CHECK (true);

-- Phase 3: Posting Rules per influencer
CREATE TABLE public.posting_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE UNIQUE,
  posts_per_day int NOT NULL DEFAULT 1,
  stories_per_day int NOT NULL DEFAULT 2,
  reels_per_week int NOT NULL DEFAULT 3,
  allowed_window_start time NOT NULL DEFAULT '09:00',
  allowed_window_end time NOT NULL DEFAULT '21:00',
  min_hours_between_posts numeric(4,1) NOT NULL DEFAULT 2.0,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  auto_publish_enabled boolean NOT NULL DEFAULT false,
  paused boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.posting_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow service role full access on posting_rules" ON public.posting_rules
  FOR ALL USING (true) WITH CHECK (true);

-- Index for scheduler queries
CREATE INDEX idx_content_queue_status_scheduled ON public.content_queue(status, scheduled_for);
CREATE INDEX idx_content_queue_influencer ON public.content_queue(influencer_id, status);
