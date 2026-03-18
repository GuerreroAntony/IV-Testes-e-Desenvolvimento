-- Add gender field to influencers
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS gender text DEFAULT 'Unknown';

-- Add new event types to the enum
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'GenderResolved';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'ProfilePhotoGenerated';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'VisualBackfilled';