
-- Table to map admin gate users (by email) to their admin panel role
CREATE TABLE public.admin_user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'sales')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.admin_user_roles ENABLE ROW LEVEL SECURITY;

-- Only service role can manage this table (edge functions use service role)
-- No anon/authenticated access needed since this is only read by edge functions

-- Seed: make all existing session emails 'admin' by default
INSERT INTO public.admin_user_roles (user_email, role)
SELECT DISTINCT user_email, 'admin'
FROM public.auth_sessions
WHERE user_email IS NOT NULL
ON CONFLICT (user_email) DO NOTHING;
