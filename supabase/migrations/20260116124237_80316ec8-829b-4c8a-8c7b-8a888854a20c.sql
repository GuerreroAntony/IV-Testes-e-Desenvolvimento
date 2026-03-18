-- Drop existing SELECT policy for influencers
DROP POLICY IF EXISTS "Users can view their own influencers" ON public.influencers;

-- Create new policy that allows:
-- 1. Users to view their own influencers (created_by = auth.uid())
-- 2. Users to view influencers without owner (created_by IS NULL)
-- 3. Admins to view ALL influencers
CREATE POLICY "Users can view their own influencers or admins see all"
  ON public.influencers
  FOR SELECT
  USING (
    (created_by = auth.uid()) 
    OR (created_by IS NULL) 
    OR public.is_admin(auth.uid())
  );

-- Also update the UPDATE policy to allow admins to update any influencer
DROP POLICY IF EXISTS "Users can update their own influencers" ON public.influencers;

CREATE POLICY "Users can update their own influencers or admins can update all"
  ON public.influencers
  FOR UPDATE
  USING (
    (created_by = auth.uid()) 
    OR public.is_admin(auth.uid())
  );