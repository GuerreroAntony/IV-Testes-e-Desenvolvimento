-- Add visual_rules_version to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS visual_rules_version integer DEFAULT 1;

-- Add media_prompt_final to store the adjusted prompt
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS media_prompt_final text;

-- Update existing items to version 1 (won't be reprocessed)
UPDATE public.content_items 
SET visual_rules_version = 1 
WHERE visual_rules_version IS NULL;

-- Add VisualPromptAdjusted event type
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'VisualPromptAdjusted';