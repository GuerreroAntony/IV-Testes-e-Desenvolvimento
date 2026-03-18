
-- Add shareboost_profile_id column to shareboost_accounts
-- This stores the LC profileId used for /statistics endpoint
ALTER TABLE public.shareboost_accounts 
ADD COLUMN IF NOT EXISTS shareboost_profile_id TEXT;

-- Add last_analytics_sync_at and last_analytics_trace_id for audit
ALTER TABLE public.shareboost_accounts
ADD COLUMN IF NOT EXISTS last_analytics_sync_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS last_analytics_trace_id TEXT,
ADD COLUMN IF NOT EXISTS last_analytics_status TEXT,
ADD COLUMN IF NOT EXISTS last_analytics_error TEXT;

-- Add analytics_sync_log to influencer_metrics_sim for audit
ALTER TABLE public.influencer_metrics_sim
ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS last_sync_source TEXT DEFAULT 'simulation';

-- Populate shareboost_profile_id from the meta JSONB field (already populated)
UPDATE public.shareboost_accounts
SET shareboost_profile_id = meta->>'profileId'
WHERE meta->>'profileId' IS NOT NULL
  AND shareboost_profile_id IS NULL;
