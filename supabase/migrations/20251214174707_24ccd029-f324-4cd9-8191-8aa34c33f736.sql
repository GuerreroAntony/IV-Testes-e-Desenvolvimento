-- Add timezone column to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'America/Sao_Paulo';

-- Add publish_pipeline_status column
DO $$ BEGIN
  CREATE TYPE public.publish_pipeline_status AS ENUM ('NotConnected', 'ReadyToSend', 'SentToPublisher', 'Published');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS publish_pipeline_status TEXT DEFAULT 'NotConnected';

-- Add Unscheduled event type if not exists (we'll handle this in code)
-- Create index for scheduling queries
CREATE INDEX IF NOT EXISTS idx_content_items_scheduled ON public.content_items(scheduled_at, status);
CREATE INDEX IF NOT EXISTS idx_content_items_status ON public.content_items(status);