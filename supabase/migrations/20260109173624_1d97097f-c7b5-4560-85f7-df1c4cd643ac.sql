-- Add custom similarity threshold per influencer
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS similarity_threshold numeric DEFAULT 0.70;

-- Set Bruno Loves to 95% threshold
UPDATE public.influencers 
SET similarity_threshold = 0.95 
WHERE id = 'b48f0863-7db4-4163-a93e-5abf1cf56845';

-- Add comment for documentation
COMMENT ON COLUMN public.influencers.similarity_threshold IS 'Custom face similarity threshold for visual generation (0.0-1.0). Default is 0.70 (70%)';