-- Add new niche values to the existing niche_type enum
-- This does NOT affect existing data - only adds new options

ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Beauty' AFTER 'Lifestyle';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Travel' AFTER 'Beauty';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Tech' AFTER 'Travel';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Education' AFTER 'Tech';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Business' AFTER 'Education';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Finance' AFTER 'Business';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Gaming' AFTER 'Finance';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Humor' AFTER 'Gaming';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Wellness' AFTER 'Humor';
ALTER TYPE public.niche_type ADD VALUE IF NOT EXISTS 'Pets' AFTER 'Wellness';