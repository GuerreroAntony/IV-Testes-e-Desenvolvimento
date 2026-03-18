-- Create instagram_accounts table
CREATE TABLE public.instagram_accounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  ig_user_id TEXT NOT NULL,
  ig_username TEXT,
  access_token TEXT NOT NULL,
  token_expires_at TIMESTAMP WITH TIME ZONE,
  is_connected BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(influencer_id)
);

-- Create publish_jobs table
CREATE TABLE public.publish_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  content_item_id UUID NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'Publishing', 'Posted', 'Failed')),
  platform TEXT NOT NULL DEFAULT 'instagram',
  platform_post_id TEXT,
  platform_permalink TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(content_item_id, platform)
);

-- Enable RLS
ALTER TABLE public.instagram_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publish_jobs ENABLE ROW LEVEL SECURITY;

-- RLS policies for instagram_accounts
CREATE POLICY "Public read access" ON public.instagram_accounts FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.instagram_accounts FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.instagram_accounts FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.instagram_accounts FOR DELETE USING (true);

-- RLS policies for publish_jobs
CREATE POLICY "Public read access" ON public.publish_jobs FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.publish_jobs FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.publish_jobs FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.publish_jobs FOR DELETE USING (true);

-- Triggers for updated_at
CREATE TRIGGER update_instagram_accounts_updated_at
  BEFORE UPDATE ON public.instagram_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_publish_jobs_updated_at
  BEFORE UPDATE ON public.publish_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add new event types
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'PublishQueued';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'PublishSuccess';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'PublishFailed';

-- Add max_posts_per_hour to settings
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS max_instagram_posts_per_hour INTEGER NOT NULL DEFAULT 3;