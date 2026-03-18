-- Add page_id and last_error to instagram_accounts table
ALTER TABLE public.instagram_accounts 
ADD COLUMN IF NOT EXISTS page_id text,
ADD COLUMN IF NOT EXISTS last_error text;

-- Create index for faster lookups by influencer_id
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_influencer 
ON public.instagram_accounts(influencer_id);