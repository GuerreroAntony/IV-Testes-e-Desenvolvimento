-- Add platform_connections table for multi-platform support
CREATE TABLE public.platform_connections (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id uuid NOT NULL,
  platform text NOT NULL, -- 'instagram', 'youtube', 'tiktok'
  platform_user_id text,
  platform_username text,
  channel_name text, -- for YouTube
  access_token text,
  refresh_token text,
  token_expires_at timestamp with time zone,
  is_connected boolean NOT NULL DEFAULT false,
  is_enabled boolean NOT NULL DEFAULT false, -- toggle for publishing
  last_sync_at timestamp with time zone,
  last_error text,
  connection_metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(influencer_id, platform)
);

-- Enable RLS
ALTER TABLE public.platform_connections ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Public read access for platform_connections" 
ON public.platform_connections FOR SELECT USING (true);

CREATE POLICY "Public insert access for platform_connections" 
ON public.platform_connections FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for platform_connections" 
ON public.platform_connections FOR UPDATE USING (true);

CREATE POLICY "Public delete access for platform_connections" 
ON public.platform_connections FOR DELETE USING (true);

-- Add video-related columns to content_items if not exist
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS video_asset_url text,
ADD COLUMN IF NOT EXISTS video_status text DEFAULT 'None',
ADD COLUMN IF NOT EXISTS video_duration_seconds integer,
ADD COLUMN IF NOT EXISTS video_error text;

-- Create multi-platform publish_jobs extension
ALTER TABLE public.publish_jobs 
ADD COLUMN IF NOT EXISTS target_platform text DEFAULT 'instagram';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_platform_connections_influencer 
ON public.platform_connections(influencer_id, platform);