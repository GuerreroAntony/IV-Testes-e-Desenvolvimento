-- Create voice-audio bucket for storing generated audio files
INSERT INTO storage.buckets (id, name, public)
VALUES ('voice-audio', 'voice-audio', true)
ON CONFLICT (id) DO NOTHING;