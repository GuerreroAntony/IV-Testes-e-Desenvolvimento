-- Drop the incorrect policy
DROP POLICY IF EXISTS "Brand clients can view their influencer subscriptions" ON public.influencer_subscriptions;

-- Create correct policy that joins through influencers table
CREATE POLICY "Brand clients can view their influencer subscriptions"
ON public.influencer_subscriptions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    JOIN brand_clients bc ON bc.id = i.brand_client_id
    WHERE i.id = influencer_subscriptions.influencer_id
    AND bc.user_id = auth.uid()
  )
);