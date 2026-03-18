-- Drop existing SELECT policy
DROP POLICY IF EXISTS "Users can view their own influencers or admins see all" ON public.influencers;

-- Create separate, simpler policies that PostgreSQL will OR together
-- Policy 1: Users see their own influencers
CREATE POLICY "Users can view own influencers"
  ON public.influencers
  FOR SELECT
  USING (created_by = auth.uid());

-- Policy 2: Anyone can see influencers without owner
CREATE POLICY "Anyone can view unowned influencers"
  ON public.influencers
  FOR SELECT
  USING (created_by IS NULL);

-- Policy 3: Admins see ALL influencers (direct subquery, no function)
CREATE POLICY "Admins can view all influencers"
  ON public.influencers
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_roles.user_id = auth.uid() 
      AND user_roles.role = 'admin'
    )
  );