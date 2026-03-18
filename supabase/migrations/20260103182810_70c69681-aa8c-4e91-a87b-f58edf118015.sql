-- Add brand context fields to campaigns table
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS brand_description text,
ADD COLUMN IF NOT EXISTS brand_segment text,
ADD COLUMN IF NOT EXISTS target_audience text,
ADD COLUMN IF NOT EXISTS brand_differentials text,
ADD COLUMN IF NOT EXISTS brand_tone text,
ADD COLUMN IF NOT EXISTS brand_website text,
ADD COLUMN IF NOT EXISTS brand_logo_url text,
ADD COLUMN IF NOT EXISTS brand_product_images jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS strategic_notes text;

-- Add comment for documentation
COMMENT ON COLUMN public.campaigns.brand_description IS 'Required brand description for content generation';
COMMENT ON COLUMN public.campaigns.brand_segment IS 'Market segment the brand operates in';
COMMENT ON COLUMN public.campaigns.target_audience IS 'Target audience for the campaign';
COMMENT ON COLUMN public.campaigns.brand_differentials IS 'Key differentiators of the brand';
COMMENT ON COLUMN public.campaigns.brand_tone IS 'Desired communication tone';
COMMENT ON COLUMN public.campaigns.brand_website IS 'Optional brand website URL';
COMMENT ON COLUMN public.campaigns.brand_logo_url IS 'URL to brand logo image';
COMMENT ON COLUMN public.campaigns.brand_product_images IS 'Array of product/service image URLs';
COMMENT ON COLUMN public.campaigns.strategic_notes IS 'Additional strategic observations';