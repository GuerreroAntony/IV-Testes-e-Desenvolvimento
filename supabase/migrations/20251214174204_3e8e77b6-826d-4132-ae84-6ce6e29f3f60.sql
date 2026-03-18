-- Add day_key column to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS day_key TEXT;

-- Add format_type column to track content format rotation
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS format_type TEXT;

-- Create index for day_key queries
CREATE INDEX IF NOT EXISTS idx_content_items_day_key ON public.content_items(day_key);
CREATE INDEX IF NOT EXISTS idx_content_items_influencer_day ON public.content_items(influencer_id, day_key);