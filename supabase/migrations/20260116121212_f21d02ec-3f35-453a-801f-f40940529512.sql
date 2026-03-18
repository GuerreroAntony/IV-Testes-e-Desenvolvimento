-- Add user_email column to auth_sessions table to track who is logging in
ALTER TABLE public.auth_sessions 
ADD COLUMN IF NOT EXISTS user_email text;