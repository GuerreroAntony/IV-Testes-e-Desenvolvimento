-- Add identity pack fields to influencers
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS identity_reference_url text,
ADD COLUMN IF NOT EXISTS identity_pack_status text DEFAULT 'None',
ADD COLUMN IF NOT EXISTS identity_descriptor text,
ADD COLUMN IF NOT EXISTS identity_seed integer,
ADD COLUMN IF NOT EXISTS identity_negative_prompt text;

-- Add visual reference fields to content_items
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS includes_creator_face boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS visual_prompt text,
ADD COLUMN IF NOT EXISTS visual_reference_url text,
ADD COLUMN IF NOT EXISTS visual_seed integer;

-- Set identity_reference_url to profile_photo_url for existing influencers
UPDATE public.influencers 
SET identity_reference_url = profile_photo_url 
WHERE profile_photo_url IS NOT NULL AND identity_reference_url IS NULL;

-- Set includes_creator_face based on format for existing content
UPDATE public.content_items 
SET includes_creator_face = true 
WHERE format IN ('SelfiePhoto', 'ReelVideo') AND includes_creator_face = false;

-- Set default identity_negative_prompt for influencers with photos
UPDATE public.influencers 
SET identity_negative_prompt = 'different person, different face, unrealistic skin, mannequin, doll, extra fingers, deformed, watermark, logo, text overlay, cartoon'
WHERE profile_photo_url IS NOT NULL AND identity_negative_prompt IS NULL;