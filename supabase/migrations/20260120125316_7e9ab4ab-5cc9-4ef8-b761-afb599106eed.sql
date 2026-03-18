-- Add separate website and instagram columns
ALTER TABLE public.waiting_list 
ADD COLUMN website TEXT,
ADD COLUMN instagram TEXT;

-- Migrate existing data from website_or_instagram to appropriate column
UPDATE public.waiting_list 
SET instagram = website_or_instagram 
WHERE website_or_instagram ILIKE '%instagram%' OR website_or_instagram ILIKE '@%';

UPDATE public.waiting_list 
SET website = website_or_instagram 
WHERE website_or_instagram IS NOT NULL 
  AND instagram IS NULL;

-- Drop old column
ALTER TABLE public.waiting_list DROP COLUMN website_or_instagram;