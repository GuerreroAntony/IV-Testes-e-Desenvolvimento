-- Add RLS policy for brand clients to view their influencer credits
CREATE POLICY "Brand clients can view their influencer credits"
ON public.influencer_credits_ledger
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    JOIN brand_clients bc ON bc.id = i.brand_client_id
    WHERE i.id = influencer_credits_ledger.influencer_id
    AND bc.user_id = auth.uid()
  )
);