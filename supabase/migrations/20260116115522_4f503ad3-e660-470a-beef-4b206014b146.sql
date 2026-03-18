-- Restore campaigns listing in /campaigns (AuthGate uses public/anon DB role)
-- Remove recursive/overly restrictive SELECT policies and allow read for gated dashboard.

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns NO FORCE ROW LEVEL SECURITY;

-- Drop existing SELECT policies (some referenced auth.uid() which is NULL for anon, and one caused recursion)
DROP POLICY IF EXISTS "Campaigns select via can_access_campaign" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns select via can_access_campaign" ON public.campaigns;
DROP POLICY IF EXISTS "Campaign visibility policy" ON public.campaigns;
DROP POLICY IF EXISTS "Users can view own campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Campaigns select" ON public.campaigns;

-- Ensure a permissive read policy for the dashboard gate (read-only intent)
CREATE POLICY "Public read campaigns (dashboard gate)"
ON public.campaigns
FOR SELECT
TO public
USING (true);

-- Keep writes restricted (remove any public write policies)
DROP POLICY IF EXISTS "Users can create campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Users can update campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Users can delete campaigns" ON public.campaigns;
