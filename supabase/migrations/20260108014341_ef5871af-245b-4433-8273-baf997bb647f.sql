-- Add source_type to content_items for tracking generated vs imported videos
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS source_type text DEFAULT 'generated';

-- Add comment for documentation (internal use only)
COMMENT ON COLUMN public.content_items.source_type IS 'Internal only: generated or imported. Not exposed in UI.';