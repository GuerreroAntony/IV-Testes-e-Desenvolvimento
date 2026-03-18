
-- analytics_sync_queue: schedule post-publish metric syncs (simpler dedup via unique on influencer+reason+rounded bucket stored as plain text column via trigger)
CREATE TABLE IF NOT EXISTS public.analytics_sync_queue (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  run_at TIMESTAMP WITH TIME ZONE NOT NULL,
  run_at_bucket TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT 'post_publish',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Dedupe: one pending job per influencer per bucket
CREATE UNIQUE INDEX IF NOT EXISTS analytics_sync_queue_dedup
  ON public.analytics_sync_queue (influencer_id, run_at_bucket)
  WHERE status = 'pending';

-- Index for cron pickup
CREATE INDEX IF NOT EXISTS analytics_sync_queue_pending_run_at
  ON public.analytics_sync_queue (run_at)
  WHERE status = 'pending';

-- Trigger to auto-fill bucket and updated_at
CREATE OR REPLACE FUNCTION public.fill_sync_queue_bucket()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  -- Bucket: YYYY-MM-DD HH:MM rounded to 30min
  NEW.run_at_bucket := to_char(NEW.run_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24') || ':' ||
    LPAD(((EXTRACT(MINUTE FROM (NEW.run_at AT TIME ZONE 'UTC'))::int / 30) * 30)::text, 2, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER sync_queue_before_insert
  BEFORE INSERT OR UPDATE ON public.analytics_sync_queue
  FOR EACH ROW
  EXECUTE FUNCTION public.fill_sync_queue_bucket();

-- RLS
ALTER TABLE public.analytics_sync_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage sync queue"
  ON public.analytics_sync_queue
  FOR ALL
  USING (public.is_admin(auth.uid()));

-- Add new columns to content_item_metrics
ALTER TABLE public.content_item_metrics
  ADD COLUMN IF NOT EXISTS metrics_availability TEXT NOT NULL DEFAULT 'processing'
    CHECK (metrics_availability IN ('available', 'processing', 'unavailable')),
  ADD COLUMN IF NOT EXISTS content_type TEXT,
  ADD COLUMN IF NOT EXISTS match_method TEXT,
  ADD COLUMN IF NOT EXISTS match_confidence INTEGER;

-- Update existing rows with data to 'available'
UPDATE public.content_item_metrics
SET metrics_availability = 'available'
WHERE (reach > 0 OR impressions > 0 OR likes > 0 OR comments > 0);
