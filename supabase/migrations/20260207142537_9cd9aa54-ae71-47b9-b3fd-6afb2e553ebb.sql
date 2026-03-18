-- Fix the overly permissive policy on influencer_daily_tasks
-- Drop the permissive one and keep only admin access (edge functions use service_role which bypasses RLS)
DROP POLICY IF EXISTS "Service role full access on daily tasks" ON public.influencer_daily_tasks;
