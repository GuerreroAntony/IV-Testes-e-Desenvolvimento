-- Add visual_locked field to track immutable visuals
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS visual_locked boolean DEFAULT false;

-- Add visual_locked_at timestamp
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS visual_locked_at timestamp with time zone;

-- Add comment for clarity
COMMENT ON COLUMN public.content_items.visual_locked IS 'When true, visual cannot be regenerated automatically';
COMMENT ON COLUMN public.content_items.visual_locked_at IS 'Timestamp when visual was locked';

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_content_items_visual_locked ON public.content_items(visual_locked) WHERE visual_locked = true;