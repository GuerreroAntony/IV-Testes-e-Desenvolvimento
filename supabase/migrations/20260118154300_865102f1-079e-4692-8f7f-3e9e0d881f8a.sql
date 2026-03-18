-- =====================================================
-- EXTEND INFLUENCER_VOICE_PROFILES FOR VOICE CLONING
-- =====================================================

ALTER TABLE public.influencer_voice_profiles
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'NotConfigured' CHECK (status IN ('NotConfigured', 'Pending', 'Ready', 'Failed')),
  ADD COLUMN IF NOT EXISTS consent_confirmed BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_confirmed_by TEXT,
  ADD COLUMN IF NOT EXISTS consent_confirmed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS sample_audio_urls JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS last_test_audio_url TEXT,
  ADD COLUMN IF NOT EXISTS error_message TEXT;

-- =====================================================
-- EXTEND VIDEO_JOBS FOR AUDIO SCRIPT
-- =====================================================

ALTER TABLE public.video_jobs
  ADD COLUMN IF NOT EXISTS script_duration_estimated_seconds INTEGER;

-- =====================================================
-- CREATE VOICE-SAMPLES STORAGE BUCKET
-- =====================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'voice-samples',
  'voice-samples',
  false,
  52428800, -- 50MB max
  ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/m4a']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for voice-samples (admin only via service role)
CREATE POLICY "Service role can manage voice samples"
  ON storage.objects FOR ALL
  USING (bucket_id = 'voice-samples')
  WITH CHECK (bucket_id = 'voice-samples');

-- =====================================================
-- CREATE VOICE-OUTPUTS STORAGE BUCKET
-- =====================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'voice-outputs',
  'voice-outputs',
  true,
  104857600, -- 100MB max
  ARRAY['audio/mpeg', 'audio/mp3', 'video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policy for voice-outputs (public read)
CREATE POLICY "Public can read voice outputs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'voice-outputs');

CREATE POLICY "Service role can manage voice outputs"
  ON storage.objects FOR ALL
  USING (bucket_id = 'voice-outputs')
  WITH CHECK (bucket_id = 'voice-outputs');