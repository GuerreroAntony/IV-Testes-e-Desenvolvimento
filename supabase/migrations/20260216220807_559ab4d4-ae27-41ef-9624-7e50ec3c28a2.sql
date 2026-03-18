
-- Add auto_publish fields to influencers
ALTER TABLE public.influencers
  ADD COLUMN IF NOT EXISTS auto_publish_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_publish_provider text NOT NULL DEFAULT 'shareboost',
  ADD COLUMN IF NOT EXISTS auto_publish_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS auto_publish_updated_by text;
