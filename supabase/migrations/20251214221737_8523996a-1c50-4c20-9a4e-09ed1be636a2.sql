-- Add economy mode and character limit settings
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS economy_mode boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS max_caption_chars_short integer NOT NULL DEFAULT 180,
ADD COLUMN IF NOT EXISTS max_caption_chars_medium integer NOT NULL DEFAULT 420,
ADD COLUMN IF NOT EXISTS max_caption_chars_long integer NOT NULL DEFAULT 800,
ADD COLUMN IF NOT EXISTS story_screen_chars integer NOT NULL DEFAULT 60,
ADD COLUMN IF NOT EXISTS reel_script_chars integer NOT NULL DEFAULT 320,
ADD COLUMN IF NOT EXISTS enable_video_generation boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS default_visual_mix_profile text NOT NULL DEFAULT 'HumanLike';

-- Add content mix fields to influencers
ALTER TABLE public.influencers
ADD COLUMN IF NOT EXISTS content_mix_profile text NOT NULL DEFAULT 'HumanLike',
ADD COLUMN IF NOT EXISTS preferred_formats text[] DEFAULT ARRAY['StaticPhoto', 'SelfiePhoto', 'ReelVideo', 'Story', 'Carousel'];

-- Add format and script fields to content_items
ALTER TABLE public.content_items
ADD COLUMN IF NOT EXISTS format text DEFAULT 'StaticPhoto',
ADD COLUMN IF NOT EXISTS caption_target_chars integer,
ADD COLUMN IF NOT EXISTS script_target_chars integer,
ADD COLUMN IF NOT EXISTS shot_list text,
ADD COLUMN IF NOT EXISTS overlays text;