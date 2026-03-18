-- Fix infinite recursion in campaigns RLS by ensuring helper bypasses RLS

CREATE OR REPLACE FUNCTION public.can_access_campaign(_campaign_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT
    public.is_admin(_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.campaigns c
      WHERE c.id = _campaign_id
        AND (
          c.b2c_user_id = _user_id
          OR (c.brand_id IS NOT NULL AND public.has_brand_access(_user_id, c.brand_id))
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

-- Ensure RLS is enabled but NOT forced (to allow the function owner to bypass)
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns NO FORCE ROW LEVEL SECURITY;
