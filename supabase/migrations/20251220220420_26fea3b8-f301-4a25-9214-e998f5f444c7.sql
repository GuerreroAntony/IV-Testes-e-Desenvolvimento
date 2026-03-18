-- Add birthday-related fields to influencer_credentials
ALTER TABLE public.influencer_credentials 
ADD COLUMN IF NOT EXISTS birth_date_source TEXT DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS birthday_post_last_year INTEGER,
ADD COLUMN IF NOT EXISTS birthday_timezone TEXT;

-- Add Birthday content type to enum
ALTER TYPE public.content_type ADD VALUE IF NOT EXISTS 'Birthday';