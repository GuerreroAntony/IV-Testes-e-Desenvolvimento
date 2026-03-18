-- Drop old policies that check for 'internal_b2b'
DROP POLICY IF EXISTS "Brand clients can insert own internal campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Brand clients can update own internal campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Brand clients can view own internal campaigns" ON public.campaigns;

-- Create new policies with correct campaign_type 'internal'
CREATE POLICY "Brand clients can insert own internal campaigns"
ON public.campaigns
FOR INSERT
WITH CHECK (
  campaign_type = 'internal'
  AND EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = owner_brand_client_id
      AND bc.user_id = auth.uid()
  )
);

CREATE POLICY "Brand clients can view own internal campaigns"
ON public.campaigns
FOR SELECT
USING (
  campaign_type = 'internal'
  AND EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = owner_brand_client_id
      AND bc.user_id = auth.uid()
  )
);

CREATE POLICY "Brand clients can update own internal campaigns"
ON public.campaigns
FOR UPDATE
USING (
  campaign_type = 'internal'
  AND EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = owner_brand_client_id
      AND bc.user_id = auth.uid()
  )
);