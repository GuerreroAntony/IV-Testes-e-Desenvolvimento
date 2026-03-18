-- Add granular visibility controls for public landing pages
ALTER TABLE public.influencers 
ADD COLUMN show_in_instagram_cards BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN show_in_content_factory BOOLEAN NOT NULL DEFAULT true;

-- Copy current is_public value to new columns for consistency
UPDATE public.influencers 
SET show_in_instagram_cards = is_public,
    show_in_content_factory = is_public;