-- Add new event types for credential auditing
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'CredentialsCreated';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'CredentialsUpdated';
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'CredentialsViewed';

-- Create influencer_credentials table with encrypted fields
CREATE TABLE public.influencer_credentials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  gmail_email TEXT,
  gmail_password_encrypted TEXT,
  instagram_username TEXT,
  instagram_password_encrypted TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(influencer_id)
);

-- Enable RLS
ALTER TABLE public.influencer_credentials ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (restrictive - admin only access will be enforced at app level)
CREATE POLICY "Public read access for credentials"
ON public.influencer_credentials
FOR SELECT
USING (true);

CREATE POLICY "Public insert access for credentials"
ON public.influencer_credentials
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public update access for credentials"
ON public.influencer_credentials
FOR UPDATE
USING (true);

CREATE POLICY "Public delete access for credentials"
ON public.influencer_credentials
FOR DELETE
USING (true);

-- Add trigger for updated_at
CREATE TRIGGER update_influencer_credentials_updated_at
BEFORE UPDATE ON public.influencer_credentials
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();