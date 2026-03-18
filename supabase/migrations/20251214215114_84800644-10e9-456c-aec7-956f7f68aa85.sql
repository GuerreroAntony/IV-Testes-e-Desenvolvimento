-- Add visual-related fields to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS visual_status text DEFAULT 'None' CHECK (visual_status IN ('None', 'VisualQueued', 'VisualGenerating', 'VisualGenerated', 'VisualFailed')),
ADD COLUMN IF NOT EXISTS visual_asset_url text,
ADD COLUMN IF NOT EXISTS visual_asset_type text DEFAULT 'Image' CHECK (visual_asset_type IN ('Image', 'Video')),
ADD COLUMN IF NOT EXISTS visual_provider text DEFAULT 'None' CHECK (visual_provider IN ('LovableAI', 'ExternalProvider', 'None')),
ADD COLUMN IF NOT EXISTS visual_error text,
ADD COLUMN IF NOT EXISTS needs_approval boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'AutoApproved' CHECK (approval_status IN ('AutoApproved', 'NeedsReview', 'Rejected'));

-- Create visual_jobs table
CREATE TABLE IF NOT EXISTS public.visual_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'Processing', 'Done', 'Failed')),
  attempts integer NOT NULL DEFAULT 0,
  provider text DEFAULT 'LovableAI' CHECK (provider IN ('LovableAI', 'ExternalProvider')),
  last_error text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT unique_content_item_job UNIQUE (content_item_id)
);

-- Enable RLS on visual_jobs
ALTER TABLE public.visual_jobs ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for visual_jobs
CREATE POLICY "Public read access" ON public.visual_jobs FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.visual_jobs FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.visual_jobs FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.visual_jobs FOR DELETE USING (true);

-- Add trigger for updated_at on visual_jobs
CREATE TRIGGER update_visual_jobs_updated_at
  BEFORE UPDATE ON public.visual_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add auto_approve_all setting to settings table
ALTER TABLE public.settings 
ADD COLUMN IF NOT EXISTS auto_approve_all boolean DEFAULT true;

-- Add new event types for visual factory
-- Note: We'll use existing event_type enum or add logs with message field