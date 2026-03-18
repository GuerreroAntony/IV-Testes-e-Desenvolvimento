-- Fix admin visibility for influencers and secure user_roles

-- 1) Replace the admin SELECT policy on influencers to use SECURITY DEFINER function
DROP POLICY IF EXISTS "Admins can view all influencers" ON public.influencers;

CREATE POLICY "Admins can view all influencers"
  ON public.influencers
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 2) Remove overly-permissive user_roles SELECT policy and replace with least-privilege
DROP POLICY IF EXISTS "Allow role check for RLS" ON public.user_roles;

-- Allow users to read only their own roles (prevents leaking who is admin)
CREATE POLICY "Users can view own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
