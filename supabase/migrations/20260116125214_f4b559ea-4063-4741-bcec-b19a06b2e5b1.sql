-- Ensure user_roles table has a policy that allows the subquery to work
-- This policy allows any authenticated user to check if ANY user is admin
-- (needed for the influencers RLS policy subquery to work)
DROP POLICY IF EXISTS "Allow role check for RLS" ON public.user_roles;

CREATE POLICY "Allow role check for RLS"
  ON public.user_roles
  FOR SELECT
  USING (true);