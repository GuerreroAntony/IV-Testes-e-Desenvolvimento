-- =====================================================
-- INFLUENCER VOICE PROFILES
-- =====================================================
CREATE TABLE public.influencer_voice_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  voice_provider TEXT NOT NULL DEFAULT 'none' CHECK (voice_provider IN ('none', 'elevenlabs', 'runway')),
  voice_id TEXT,
  voice_name TEXT,
  language TEXT DEFAULT 'pt-BR',
  sample_audio_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(influencer_id)
);

-- Enable RLS
ALTER TABLE public.influencer_voice_profiles ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view voice profiles" ON public.influencer_voice_profiles
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage voice profiles" ON public.influencer_voice_profiles
  FOR ALL USING (public.is_admin(auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_influencer_voice_profiles_updated_at
  BEFORE UPDATE ON public.influencer_voice_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- VIDEO JOBS TABLE
-- =====================================================
CREATE TABLE public.video_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  content_id UUID REFERENCES public.content_items(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'runway' CHECK (provider IN ('runway', 'lovable')),
  status TEXT NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'GeneratingVideo', 'GeneratingAudio', 'Merging', 'Done', 'Failed', 'NeedsVoiceSetup')),
  runway_task_id TEXT,
  raw_video_url TEXT,
  audio_url TEXT,
  final_video_url TEXT,
  duration_seconds INTEGER DEFAULT 5 CHECK (duration_seconds IN (5, 10)),
  aspect_ratio TEXT DEFAULT '9:16',
  prompt_text TEXT,
  audio_script_text TEXT,
  error_code TEXT,
  error_message TEXT,
  attempts INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.video_jobs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view video jobs" ON public.video_jobs
  FOR SELECT USING (true);

CREATE POLICY "Admins can manage video jobs" ON public.video_jobs
  FOR ALL USING (public.is_admin(auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_video_jobs_updated_at
  BEFORE UPDATE ON public.video_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Index for efficient queries
CREATE INDEX idx_video_jobs_influencer ON public.video_jobs(influencer_id);
CREATE INDEX idx_video_jobs_content ON public.video_jobs(content_id);
CREATE INDEX idx_video_jobs_status ON public.video_jobs(status);

-- =====================================================
-- EXTEND SETTINGS TABLE
-- =====================================================
ALTER TABLE public.settings 
  ADD COLUMN IF NOT EXISTS runway_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS video_generation_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS default_video_duration_seconds INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS video_daily_cap_per_influencer INTEGER DEFAULT 3,
  ADD COLUMN IF NOT EXISTS elevenlabs_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS video_merge_enabled BOOLEAN DEFAULT true;

-- =====================================================
-- EXTEND CONTENT_ITEMS FOR VIDEO PIPELINE STATUS
-- =====================================================
ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS voice_audio_url TEXT,
  ADD COLUMN IF NOT EXISTS voice_status TEXT DEFAULT 'None' CHECK (voice_status IN ('None', 'Queued', 'Generating', 'Ready', 'Failed', 'NeedsVoiceSetup'));