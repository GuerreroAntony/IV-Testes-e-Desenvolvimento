-- Add 'advertiser' to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'advertiser';

-- Drop the trigger that auto-assigns 'creator' to all new users
DROP TRIGGER IF EXISTS on_auth_user_created_assign_role ON auth.users;

-- Drop the function if it's no longer needed
DROP FUNCTION IF EXISTS public.assign_creator_role();