-- Create storage bucket for visual assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('visual-assets', 'visual-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to visual assets
CREATE POLICY "Public read access for visual assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'visual-assets');

-- Allow authenticated users to upload visual assets
CREATE POLICY "Service role upload for visual assets"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'visual-assets');

-- Allow updates
CREATE POLICY "Service role update for visual assets"
ON storage.objects FOR UPDATE
USING (bucket_id = 'visual-assets');

-- Allow deletes
CREATE POLICY "Service role delete for visual assets"
ON storage.objects FOR DELETE
USING (bucket_id = 'visual-assets');