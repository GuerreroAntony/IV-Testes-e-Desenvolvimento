-- Add logo_url column to brand_clients
ALTER TABLE public.brand_clients 
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Create storage bucket for client logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('client-logos', 'client-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to client logos
CREATE POLICY "Public read client logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'client-logos');

-- Allow authenticated users to upload client logos
CREATE POLICY "Allow upload client logos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'client-logos');

-- Allow update/delete for client logos
CREATE POLICY "Allow update client logos"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'client-logos');

CREATE POLICY "Allow delete client logos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'client-logos');