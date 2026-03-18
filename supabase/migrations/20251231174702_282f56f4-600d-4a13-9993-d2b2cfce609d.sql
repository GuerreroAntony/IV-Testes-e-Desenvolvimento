-- Add Archived status to the influencer_status_type enum
ALTER TYPE influencer_status_type ADD VALUE IF NOT EXISTS 'Archived';

-- Add archival and deletion tracking columns
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS archived_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS deleted_reason text;

-- Add event types for archiving/deleting
-- Note: Using existing event types where possible, or casting as needed