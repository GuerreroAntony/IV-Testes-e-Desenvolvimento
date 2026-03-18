-- Drop the overly permissive public read policy
DROP POLICY IF EXISTS "Public read access" ON public.campaigns;

-- Create a proper RLS policy for campaigns
-- Users can see campaigns they created (B2C) or campaigns associated with their influencers
CREATE POLICY "Users can view own campaigns"
ON public.campaigns
FOR SELECT
USING (
  -- B2C user can see their own campaigns
  b2c_user_id = auth.uid()
  -- OR brand viewer access (existing logic)
  OR (brand_id IS NOT NULL AND has_brand_access(auth.uid(), brand_id))
  -- OR campaigns associated with user's influencers (via campaign_influencers)
  OR id IN (
    SELECT ci.campaign_id 
    FROM campaign_influencers ci
    JOIN influencers i ON i.id = ci.influencer_id
    WHERE i.created_by = auth.uid()
  )
);

-- Also fix the overly permissive update/delete policies
DROP POLICY IF EXISTS "Public update access" ON public.campaigns;
DROP POLICY IF EXISTS "Public delete access" ON public.campaigns;
DROP POLICY IF EXISTS "Public insert access" ON public.campaigns;

-- Create proper insert policy: users can create B2C campaigns
CREATE POLICY "Users can create B2C campaigns"
ON public.campaigns
FOR INSERT
WITH CHECK (
  b2c_user_id = auth.uid()
);

-- Create proper update policy: users can update their own campaigns
CREATE POLICY "Users can update own campaigns"
ON public.campaigns
FOR UPDATE
USING (
  b2c_user_id = auth.uid()
);

-- Create proper delete policy: users can delete their own campaigns  
CREATE POLICY "Users can delete own campaigns"
ON public.campaigns
FOR DELETE
USING (
  b2c_user_id = auth.uid()
);