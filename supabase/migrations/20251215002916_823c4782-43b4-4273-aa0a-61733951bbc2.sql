-- Create access_control table for password protection
CREATE TABLE public.access_control (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  password_hash TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create auth_sessions table for session management
CREATE TABLE public.auth_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_hint TEXT,
  user_agent_hint TEXT
);

-- Enable RLS
ALTER TABLE public.access_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;

-- Public read/write for access_control (admin only in practice via edge function)
CREATE POLICY "Public access for access_control" ON public.access_control FOR ALL USING (true) WITH CHECK (true);

-- Public access for sessions (managed via edge function)
CREATE POLICY "Public access for auth_sessions" ON public.auth_sessions FOR ALL USING (true) WITH CHECK (true);

-- Add trigger for updated_at on access_control
CREATE TRIGGER update_access_control_updated_at
  BEFORE UPDATE ON public.access_control
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add LoginAttempt to event_type enum
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'LoginAttempt';

-- Seed initial password (hash of "TEMP-CHANGE-ME" using simple base64 for demo, 
-- will be replaced with proper bcrypt via edge function)
INSERT INTO public.access_control (password_hash, is_enabled)
VALUES ('VEVNUC1DSEFOR0UtTUU=', true);