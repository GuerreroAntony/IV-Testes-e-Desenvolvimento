-- Fix: Drop overly permissive "Service role can manage wallets" policy
-- Service role already bypasses RLS, so this policy only serves to allow anonymous/anon access
DROP POLICY IF EXISTS "Service role can manage wallets" ON public.user_wallets;

-- Keep existing: "Users can view their own wallet" SELECT policy (auth.uid() = user_id)
-- No additional write policies needed since wallet mutations go through edge functions with service_role
