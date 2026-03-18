-- Fix campaigns RLS infinite recursion by moving access logic into a SECURITY DEFINER function

-- 1) Access helper (bypasses RLS safely)
CREATE OR REPLACE FUNCTION public.can_access_campaign(_campaign_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    -- Admins can see everything
    public.is_admin(_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.campaigns c
      WHERE c.id = _campaign_id
        AND (
          -- B2C owner
          c.b2c_user_id = _user_id
          -- Brand portal access
          OR (c.brand_id IS NOT NULL AND public.has_brand_access(_user_id, c.brand_id))
          -- Campaign linked to an influencer created by the user
          OR EXISTS (
            SELECT 1
            FROM public.campaign_influencers ci
            JOIN public.influencers i ON i.id = ci.influencer_id
            WHERE ci.campaign_id = c.id
              AND i.created_by = _user_id
          )
        )
    );
$$;

-- 2) Replace campaigns policies to use the helper
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Users can create own campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Users can update own campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Users can delete own campaigns" ON public.campaigns;

-- Read: use helper to avoid recursion
CREATE POLICY "Campaigns select via can_access_campaign"
ON public.campaigns
FOR SELECT
TO authenticated
USING (
  public.can_access_campaign(id, auth.uid())
);

-- Insert: allow admins OR B2C creators inserting their own B2C campaigns
CREATE POLICY "Campaigns insert own (or admin)"
ON public.campaigns
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin(auth.uid())
  OR (
    campaign_type = 'B2C'
    AND b2c_user_id = auth.uid()
  )
);

-- Update: allow admins OR owner updating their own B2C campaigns
CREATE POLICY "Campaigns update own (or admin)"
ON public.campaigns
FOR UPDATE
TO authenticated
USING (
  public.is_admin(auth.uid())
  OR (campaign_type = 'B2C' AND b2c_user_id = auth.uid())
)
WITH CHECK (
  public.is_admin(auth.uid())
  OR (campaign_type = 'B2C' AND b2c_user_id = auth.uid())
);

-- Delete: allow admins OR owner deleting their own B2C campaigns
CREATE POLICY "Campaigns delete own (or admin)"
ON public.campaigns
FOR DELETE
TO authenticated
USING (
  public.is_admin(auth.uid())
  OR (campaign_type = 'B2C' AND b2c_user_id = auth.uid())
);
