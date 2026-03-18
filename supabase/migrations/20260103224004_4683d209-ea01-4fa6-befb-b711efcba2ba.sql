-- Add identity_images column to influencers table for storing reference images
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS identity_images jsonb DEFAULT '[]'::jsonb;

-- Add a comment to describe the column
COMMENT ON COLUMN public.influencers.identity_images IS 'Array of 5-8 reference images of the same person for visual identity consistency';

-- Create storage bucket for identity images
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('identity-images', 'identity-images', true, 10485760)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for identity images bucket
CREATE POLICY "Public read access for identity images"
ON storage.objects FOR SELECT
USING (bucket_id = 'identity-images');

CREATE POLICY "Public insert access for identity images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'identity-images');

CREATE POLICY "Public update access for identity images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'identity-images');

CREATE POLICY "Public delete access for identity images"
ON storage.objects FOR DELETE
USING (bucket_id = 'identity-images');