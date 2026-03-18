
-- Shareboost integration config per brand_client
CREATE TABLE public.shareboost_integrations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brand_client_id UUID NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL,
  access_token TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(brand_client_id)
);

ALTER TABLE public.shareboost_integrations ENABLE ROW LEVEL SECURITY;

-- Synced social accounts from Shareboost
CREATE TABLE public.shareboost_accounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL REFERENCES public.shareboost_integrations(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'instagram',
  display_name TEXT,
  avatar_url TEXT,
  meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(integration_id, account_id)
);

ALTER TABLE public.shareboost_accounts ENABLE ROW LEVEL SECURITY;

-- Link influencer to shareboost account(s)
CREATE TABLE public.influencer_shareboost_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  shareboost_account_id UUID NOT NULL REFERENCES public.shareboost_accounts(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(influencer_id, shareboost_account_id)
);

ALTER TABLE public.influencer_shareboost_links ENABLE ROW LEVEL SECURITY;

-- Timestamps trigger
CREATE TRIGGER update_shareboost_integrations_updated_at
  BEFORE UPDATE ON public.shareboost_integrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
