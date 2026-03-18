-- Add is_public column to control public visibility
ALTER TABLE public.influencers 
ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT true;

-- Hide Eric Surita and Bruno Loves from public pages
UPDATE public.influencers 
SET is_public = false 
WHERE handle IN ('ericsurita', 'brunoloves');