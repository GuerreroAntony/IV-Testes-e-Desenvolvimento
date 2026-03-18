-- Add story_rules_version column to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS story_rules_version integer DEFAULT 1;

-- Set version 2 as default for new items going forward
ALTER TABLE public.content_items 
ALTER COLUMN story_rules_version SET DEFAULT 2;

-- Add StoryTextSanitized to event_type enum
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'StoryTextSanitized';