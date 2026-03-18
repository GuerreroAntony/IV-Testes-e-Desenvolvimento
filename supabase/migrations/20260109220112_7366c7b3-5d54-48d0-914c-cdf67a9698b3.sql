-- Create angelica_system_identity table to track Angélica influencer
CREATE TABLE public.angelica_system_identity (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  handle TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.angelica_system_identity ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (edge functions use service role)
CREATE POLICY "Service role has full access to angelica_system_identity"
ON public.angelica_system_identity
FOR ALL
USING (true)
WITH CHECK (true);

-- Add index for handle lookups
CREATE INDEX idx_angelica_system_identity_handle ON public.angelica_system_identity(handle);