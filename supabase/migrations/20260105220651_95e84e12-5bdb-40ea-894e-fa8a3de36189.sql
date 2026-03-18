-- Add VideoShort to content_type enum
ALTER TYPE content_type ADD VALUE IF NOT EXISTS 'VideoShort';

-- Create video_shorts bucket for storing generated videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-shorts', 'video-shorts', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy for video-shorts bucket (public read)
CREATE POLICY "Public read video shorts"
ON storage.objects FOR SELECT
USING (bucket_id = 'video-shorts');

-- Allow service role to insert videos
CREATE POLICY "Service insert video shorts"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'video-shorts');

-- Add video-specific columns to content_items if not exist
DO $$ 
BEGIN
  -- Add video_scenes column to store scene breakdown
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'content_items' AND column_name = 'video_scenes') THEN
    ALTER TABLE content_items ADD COLUMN video_scenes jsonb DEFAULT NULL;
  END IF;
  
  -- Add video_music_style column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'content_items' AND column_name = 'video_music_style') THEN
    ALTER TABLE content_items ADD COLUMN video_music_style text DEFAULT NULL;
  END IF;
  
  -- Add platform_targets column for multi-platform support
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'content_items' AND column_name = 'platform_targets') THEN
    ALTER TABLE content_items ADD COLUMN platform_targets text[] DEFAULT ARRAY['Instagram Reels']::text[];
  END IF;
END $$;