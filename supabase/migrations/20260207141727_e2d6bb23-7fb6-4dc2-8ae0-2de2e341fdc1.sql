-- Create storage bucket for brand guide files (PDFs, docs)
INSERT INTO storage.buckets (id, name, public) VALUES ('brand-guides', 'brand-guides', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to brand-guides bucket
CREATE POLICY "Authenticated users can upload brand guides"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'brand-guides' AND auth.role() = 'authenticated');

-- Allow public read access to brand guides
CREATE POLICY "Brand guides are publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'brand-guides');

-- Allow authenticated users to delete their uploads
CREATE POLICY "Authenticated users can delete brand guides"
ON storage.objects FOR DELETE
USING (bucket_id = 'brand-guides' AND auth.role() = 'authenticated');

-- Also ensure brand-assets bucket allows uploads for creative bank
-- (brand-assets bucket already exists and is public)
CREATE POLICY "Authenticated users can upload brand assets"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'brand-assets' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete brand assets"
ON storage.objects FOR DELETE
USING (bucket_id = 'brand-assets' AND auth.role() = 'authenticated');