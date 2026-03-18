-- Add profile photo fields to influencers table
ALTER TABLE public.influencers
ADD COLUMN IF NOT EXISTS profile_photo_url text,
ADD COLUMN IF NOT EXISTS profile_photo_status text DEFAULT 'None',
ADD COLUMN IF NOT EXISTS profile_photo_provider text DEFAULT 'None',
ADD COLUMN IF NOT EXISTS profile_photo_prompt text;