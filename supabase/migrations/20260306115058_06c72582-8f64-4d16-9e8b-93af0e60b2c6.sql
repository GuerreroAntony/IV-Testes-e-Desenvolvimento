
-- Add video_engine column to heygen_jobs for VEO3 support
ALTER TABLE public.heygen_jobs
  ADD COLUMN IF NOT EXISTS video_engine TEXT DEFAULT 'heygen',
  ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS operation_id TEXT;

-- Create cinematic-videos storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('cinematic-videos', 'cinematic-videos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to cinematic-videos bucket
CREATE POLICY "Public read access for cinematic-videos"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'cinematic-videos');

-- Allow authenticated insert to cinematic-videos bucket
CREATE POLICY "Service role insert for cinematic-videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'cinematic-videos');
