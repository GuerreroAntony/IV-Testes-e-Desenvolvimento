-- Update RLS policy for campaign_influencers to allow brand clients to see campaigns with their influencers
DROP POLICY IF EXISTS "Campaign influencers visibility" ON public.campaign_influencers;

CREATE POLICY "Campaign influencers visibility" 
ON public.campaign_influencers 
FOR SELECT 
USING (
  is_admin(auth.uid()) 
  OR (influencer_id IN (
    SELECT i.id FROM influencers i WHERE i.created_by = auth.uid()
  ))
  OR (campaign_id IN (
    SELECT c.id FROM campaigns c WHERE c.b2c_user_id = auth.uid()
  ))
  -- NEW: Allow brand clients to see campaign_influencers for their influencers
  OR (influencer_id IN (
    SELECT i.id FROM influencers i 
    JOIN brand_clients bc ON bc.id = i.brand_client_id 
    WHERE bc.user_id = auth.uid()
  ))
);