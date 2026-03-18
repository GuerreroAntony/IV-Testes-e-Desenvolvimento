
-- Drop the legacy RLS policy that uses influencers.brand_client_id
DROP POLICY IF EXISTS "Brand clients can view their influencer credits" ON public.influencer_credits_ledger;

-- Create new RLS policy using the influencer_clients junction table (N:N model)
CREATE POLICY "Brand clients can view their influencer credits"
ON public.influencer_credits_ledger
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = influencer_credits_ledger.influencer_id
      AND bc.user_id = auth.uid()
  )
);
