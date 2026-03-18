-- Add status column to creative_assets for approval flow
ALTER TABLE public.creative_assets
ADD COLUMN status TEXT NOT NULL DEFAULT 'preview';

-- Update existing records to approved (they were already credit-consumed)
UPDATE public.creative_assets SET status = 'approved' WHERE source = 'agency_module';

-- Add approved_at timestamp
ALTER TABLE public.creative_assets
ADD COLUMN approved_at TIMESTAMPTZ;