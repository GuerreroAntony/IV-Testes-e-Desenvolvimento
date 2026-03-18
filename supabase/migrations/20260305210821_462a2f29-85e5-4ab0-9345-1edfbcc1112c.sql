
-- Add structured logging columns to publish_jobs
ALTER TABLE public.publish_jobs 
ADD COLUMN IF NOT EXISTS request_id uuid DEFAULT gen_random_uuid(),
ADD COLUMN IF NOT EXISTS function_name text,
ADD COLUMN IF NOT EXISTS shareboost_account_id text,
ADD COLUMN IF NOT EXISTS shareboost_profile_id text,
ADD COLUMN IF NOT EXISTS http_status integer,
ADD COLUMN IF NOT EXISTS trace_id text,
ADD COLUMN IF NOT EXISTS api_message text,
ADD COLUMN IF NOT EXISTS api_response_summary text,
ADD COLUMN IF NOT EXISTS started_at timestamptz,
ADD COLUMN IF NOT EXISTS finished_at timestamptz,
ADD COLUMN IF NOT EXISTS state_transition text,
ADD COLUMN IF NOT EXISTS confirmation_source text;

-- Add carry-forward tracking to influencer_metrics_sim
ALTER TABLE public.influencer_metrics_sim
ADD COLUMN IF NOT EXISTS raw_followers_value integer,
ADD COLUMN IF NOT EXISTS followers_source text DEFAULT 'api';
