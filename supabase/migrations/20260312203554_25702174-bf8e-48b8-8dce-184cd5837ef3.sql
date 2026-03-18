
-- 1. Add influencer_type enum
CREATE TYPE public.influencer_type AS ENUM ('human', 'hybrid', 'character');

-- 2. Add influencer_type column to influencers (default 'human' so nothing breaks)
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS influencer_type public.influencer_type NOT NULL DEFAULT 'human';

-- 3. Character category enum
CREATE TYPE public.character_category AS ENUM (
  'mascot', 'alien', 'cartoon', 'educational', 'kids', 
  'fantasy', 'animal', 'sci-fi', 'brand_character', 'custom'
);

-- 4. Character profile status enum
CREATE TYPE public.character_profile_status AS ENUM ('draft', 'active', 'archived');

-- 5. Character profiles table
CREATE TABLE public.character_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES public.influencers(id) ON DELETE CASCADE NOT NULL,
  character_name TEXT NOT NULL,
  internal_name TEXT,
  category public.character_category NOT NULL DEFAULT 'cartoon',
  short_description TEXT,
  public_bio TEXT,
  universe_name TEXT,
  backstory TEXT,
  language TEXT DEFAULT 'pt-BR',
  audience TEXT,
  personality_json JSONB DEFAULT '{}'::jsonb,
  visual_identity_json JSONB DEFAULT '{}'::jsonb,
  style_lock_json JSONB DEFAULT '{"style_lock":true,"palette_lock":true,"proportion_lock":true,"clothing_lock":true,"accessory_lock":true,"expression_bias":"neutral","rendering_mode":"2D premium cartoon"}'::jsonb,
  story_universe_json JSONB DEFAULT '{}'::jsonb,
  content_modes_json JSONB DEFAULT '[]'::jsonb,
  continuity_preset TEXT DEFAULT 'ultra_consistent',
  continuity_controls_json JSONB DEFAULT '{"preserve_colors":true,"preserve_proportions":true,"preserve_outfit":true,"allow_expressive_variations":false,"allow_seasonal_variations":false,"allow_prop_variations":true,"preserve_expression_range":true,"preserve_silhouette":true,"preserve_line_style":true,"preserve_rendering_style":true}'::jsonb,
  identity_prompt TEXT,
  advanced_settings_json JSONB DEFAULT '{}'::jsonb,
  status public.character_profile_status DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(influencer_id)
);

-- 6. Character reference assets table
CREATE TABLE public.character_reference_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_profile_id UUID REFERENCES public.character_profiles(id) ON DELETE CASCADE NOT NULL,
  asset_type TEXT NOT NULL,
  file_url TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  metadata_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Character scene memory table
CREATE TABLE public.character_scene_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_profile_id UUID REFERENCES public.character_profiles(id) ON DELETE CASCADE NOT NULL,
  scene_type TEXT,
  scene_summary TEXT,
  cast_json JSONB DEFAULT '[]'::jsonb,
  wardrobe_json JSONB DEFAULT '{}'::jsonb,
  location_json JSONB DEFAULT '{}'::jsonb,
  continuity_notes TEXT,
  generated_assets_json JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Character episode memory table
CREATE TABLE public.character_episode_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_profile_id UUID REFERENCES public.character_profiles(id) ON DELETE CASCADE NOT NULL,
  episode_title TEXT,
  premise TEXT,
  conflict TEXT,
  resolution TEXT,
  canon_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Character generation jobs table
CREATE TABLE public.character_generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_profile_id UUID REFERENCES public.character_profiles(id) ON DELETE CASCADE NOT NULL,
  job_type TEXT NOT NULL,
  prompt_input_json JSONB DEFAULT '{}'::jsonb,
  output_json JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 10. Enable RLS on all new tables
ALTER TABLE public.character_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_reference_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_scene_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_episode_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_generation_jobs ENABLE ROW LEVEL SECURITY;

-- 11. RLS policies - admin full access
CREATE POLICY "Admin full access on character_profiles" ON public.character_profiles FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admin full access on character_reference_assets" ON public.character_reference_assets FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admin full access on character_scene_memory" ON public.character_scene_memory FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admin full access on character_episode_memory" ON public.character_episode_memory FOR ALL TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admin full access on character_generation_jobs" ON public.character_generation_jobs FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- 12. Insert feature flag for character studio
INSERT INTO public.admin_feature_flags (flag_key, description, enabled)
VALUES ('feature_character_studio', 'Character Studio module for non-human influencers', true)
ON CONFLICT DO NOTHING;

-- 13. Create storage bucket for character assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('character-assets', 'character-assets', true)
ON CONFLICT DO NOTHING;

-- 14. Storage RLS for character-assets bucket
CREATE POLICY "Admin can upload character assets" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'character-assets' AND public.is_admin(auth.uid()));
CREATE POLICY "Anyone can view character assets" ON storage.objects FOR SELECT USING (bucket_id = 'character-assets');
CREATE POLICY "Admin can delete character assets" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'character-assets' AND public.is_admin(auth.uid()));
