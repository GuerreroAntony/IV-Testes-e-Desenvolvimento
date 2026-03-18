-- Add subscription_valid_until field for billing control
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS subscription_valid_until TIMESTAMP WITH TIME ZONE;

-- Add index for efficient subscription queries
CREATE INDEX IF NOT EXISTS idx_influencers_subscription_valid_until 
ON public.influencers(subscription_valid_until) 
WHERE deleted_at IS NULL;

-- Comment for documentation
COMMENT ON COLUMN public.influencers.subscription_valid_until IS 'Date until which the subscription is valid. Calendar access is blocked for months beyond this date.';