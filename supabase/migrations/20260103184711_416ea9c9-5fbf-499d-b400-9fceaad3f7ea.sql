-- Add brand_type column to campaigns table for AI behavior control
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS brand_type text DEFAULT 'unknown' CHECK (brand_type IN ('known', 'unknown'));

-- Add keywords column for important brand keywords
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS brand_keywords text;

-- Create storage bucket for brand assets if not exists
INSERT INTO storage.buckets (id, name, public) 
VALUES ('brand-assets', 'brand-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Create policy for brand assets uploads
CREATE POLICY "Allow public read access to brand-assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'brand-assets');

CREATE POLICY "Allow public insert access to brand-assets"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'brand-assets');

CREATE POLICY "Allow public delete access to brand-assets"
ON storage.objects FOR DELETE
USING (bucket_id = 'brand-assets');