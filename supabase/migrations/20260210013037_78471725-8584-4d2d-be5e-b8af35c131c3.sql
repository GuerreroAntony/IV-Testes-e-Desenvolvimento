
INSERT INTO storage.buckets (id, name, public) VALUES ('campaign-assets', 'campaign-assets', true);

CREATE POLICY "Public read campaign assets" ON storage.objects FOR SELECT USING (bucket_id = 'campaign-assets');
CREATE POLICY "Service role upload campaign assets" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'campaign-assets');
CREATE POLICY "Service role update campaign assets" ON storage.objects FOR UPDATE USING (bucket_id = 'campaign-assets');
