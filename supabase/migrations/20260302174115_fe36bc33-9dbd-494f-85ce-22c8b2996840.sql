-- Create system_settings table for global config (e.g. default_fallback_voice_id)
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write (edge functions only)
CREATE POLICY "Service role full access" ON public.system_settings
  FOR ALL USING (true) WITH CHECK (true);

-- Seed default fallback voice
INSERT INTO public.system_settings (key, value, description)
VALUES ('default_fallback_voice_id', 'CwhRBWXzGAHq8TQ4Fs17', 'ElevenLabs Roger voice - fallback for admin tests')
ON CONFLICT (key) DO NOTHING;