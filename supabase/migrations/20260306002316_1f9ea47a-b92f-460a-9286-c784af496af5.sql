-- Add storage policies for voice-audio bucket
CREATE POLICY "Public read voice audio"
ON storage.objects FOR SELECT
USING (bucket_id = 'voice-audio');

CREATE POLICY "Public insert voice audio"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'voice-audio');

CREATE POLICY "Public update voice audio"
ON storage.objects FOR UPDATE
USING (bucket_id = 'voice-audio');

CREATE POLICY "Public delete voice audio"
ON storage.objects FOR DELETE
USING (bucket_id = 'voice-audio');