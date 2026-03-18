-- Add UPDATE policy to influencer_pricing table to allow metric updates
CREATE POLICY "Allow public update on influencer_pricing"
ON public.influencer_pricing
FOR UPDATE
USING (true)
WITH CHECK (true);