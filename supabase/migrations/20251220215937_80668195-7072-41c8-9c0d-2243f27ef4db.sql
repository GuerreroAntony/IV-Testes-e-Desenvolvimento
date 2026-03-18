-- Add birth_date column to influencer_credentials
ALTER TABLE public.influencer_credentials 
ADD COLUMN IF NOT EXISTS birth_date DATE;