-- Drop the old check constraint
ALTER TABLE public.influencers DROP CONSTRAINT IF EXISTS influencers_owner_type_check;

-- Add updated check constraint that includes 'brand' for B2B brand clients
ALTER TABLE public.influencers ADD CONSTRAINT influencers_owner_type_check 
CHECK (owner_type = ANY (ARRAY['internal'::text, 'user_created'::text, 'brand'::text]));