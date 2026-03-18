-- Add fields for user-created virtual influencers with subscription plans
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS owner_type text DEFAULT 'internal' CHECK (owner_type IN ('internal', 'user_created')),
ADD COLUMN IF NOT EXISTS subscription_plan text CHECK (subscription_plan IN ('basic', 'intermediate', 'advanced')),
ADD COLUMN IF NOT EXISTS subscription_status text DEFAULT 'none' CHECK (subscription_status IN ('none', 'pending_approval', 'active', 'suspended', 'cancelled')),
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS approved_by text,
ADD COLUMN IF NOT EXISTS user_description text;

-- Add comment for documentation
COMMENT ON COLUMN public.influencers.owner_type IS 'internal = created by InfluencerOS, user_created = created by external users';
COMMENT ON COLUMN public.influencers.subscription_plan IS 'basic = 1x/week, intermediate = 3x/week, advanced = daily';
COMMENT ON COLUMN public.influencers.subscription_status IS 'Lifecycle: pending_approval -> active -> suspended/cancelled';
COMMENT ON COLUMN public.influencers.user_description IS 'Original description provided by user during creation';