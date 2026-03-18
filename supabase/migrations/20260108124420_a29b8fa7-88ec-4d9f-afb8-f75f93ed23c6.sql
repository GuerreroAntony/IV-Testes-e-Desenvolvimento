-- Add B2C campaign fields to campaigns table
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS campaign_type text NOT NULL DEFAULT 'internal',
ADD COLUMN IF NOT EXISTS b2c_company_description text,
ADD COLUMN IF NOT EXISTS b2c_company_images jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS b2c_external_links jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS b2c_generation_count integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS b2c_content_validated boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS b2c_validation_error text,
ADD COLUMN IF NOT EXISTS b2c_user_id uuid,
ADD COLUMN IF NOT EXISTS b2c_internal_prompt text;

-- Add constraint for campaign_type
ALTER TABLE public.campaigns
ADD CONSTRAINT campaign_type_check CHECK (campaign_type IN ('internal', 'B2C'));

-- Create index for B2C campaigns lookup
CREATE INDEX IF NOT EXISTS idx_campaigns_b2c_type ON public.campaigns(campaign_type) WHERE campaign_type = 'B2C';
CREATE INDEX IF NOT EXISTS idx_campaigns_b2c_user ON public.campaigns(b2c_user_id) WHERE b2c_user_id IS NOT NULL;