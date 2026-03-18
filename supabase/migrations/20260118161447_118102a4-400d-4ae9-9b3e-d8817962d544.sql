-- Add video_execution_mode to settings (global default)
ALTER TABLE public.settings 
ADD COLUMN IF NOT EXISTS video_execution_mode TEXT DEFAULT 'narration_only' 
CHECK (video_execution_mode IN ('narration_only', 'talking_head_only', 'mixed_auto'));

-- Add video_mode column to video_jobs to track which mode was used
ALTER TABLE public.video_jobs
ADD COLUMN IF NOT EXISTS video_mode TEXT DEFAULT 'narration'
CHECK (video_mode IN ('narration', 'talking_head'));

-- Add video_mode to content_items for display
ALTER TABLE public.content_items
ADD COLUMN IF NOT EXISTS video_mode TEXT DEFAULT NULL;

-- Add last_video_mode to influencers for mixed_auto alternation
ALTER TABLE public.influencers
ADD COLUMN IF NOT EXISTS last_video_mode TEXT DEFAULT NULL;

-- Add similarity_threshold_min to settings for talking_head requirement
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS talking_head_similarity_min NUMERIC(4,2) DEFAULT 0.95;

-- Comment for documentation
COMMENT ON COLUMN public.settings.video_execution_mode IS 'Video generation mode: narration_only (default), talking_head_only, or mixed_auto (alternates)';
COMMENT ON COLUMN public.video_jobs.video_mode IS 'Actual mode used: narration (voiceover) or talking_head (lip-sync)';
COMMENT ON COLUMN public.influencers.last_video_mode IS 'Last video mode used for mixed_auto alternation';