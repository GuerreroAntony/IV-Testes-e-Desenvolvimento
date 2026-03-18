-- Add new fields to campaigns table for prompt-based generation
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS brand_name text,
ADD COLUMN IF NOT EXISTS campaign_prompt text,
ADD COLUMN IF NOT EXISTS key_messages text,
ADD COLUMN IF NOT EXISTS do_not_say text,
ADD COLUMN IF NOT EXISTS use_influencer_in_art boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS use_influencer_name_in_text boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS language text DEFAULT 'pt-BR',
ADD COLUMN IF NOT EXISTS generated_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone;

-- Add status column to campaign_influencers for per-influencer tracking
ALTER TABLE public.campaign_influencers
ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS content_generated_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone;

-- Update campaign_status_type enum to include new statuses
-- First check if we need to add new values
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'Generated' AND enumtypid = 'campaign_status_type'::regtype) THEN
    ALTER TYPE campaign_status_type ADD VALUE 'Generated';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'Running' AND enumtypid = 'campaign_status_type'::regtype) THEN
    ALTER TYPE campaign_status_type ADD VALUE 'Running';
  END IF;
END $$;