
-- CRM Lead stages enum
CREATE TYPE public.crm_lead_origin AS ENUM ('waitlist', 'manual', 'inbound', 'referral');
CREATE TYPE public.crm_lead_stage AS ENUM ('novo', 'contato_feito', 'qualificado', 'proposta_enviada', 'negociacao', 'aprovado', 'virou_cliente', 'perdido');
CREATE TYPE public.crm_lead_interest AS ENUM ('influencer_virtual', 'gemeo_digital', 'campanha', 'b2b_marca');
CREATE TYPE public.crm_activity_type AS ENUM ('call', 'whatsapp', 'email', 'meeting', 'note', 'status_change');
CREATE TYPE public.crm_quote_status AS ENUM ('draft', 'sent', 'approved', 'rejected');

-- 1) crm_leads
CREATE TABLE public.crm_leads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  origin crm_lead_origin NOT NULL DEFAULT 'manual',
  full_name TEXT NOT NULL,
  company_name TEXT,
  email TEXT,
  phone_whatsapp TEXT,
  instagram_handle TEXT,
  interested_in crm_lead_interest,
  notes TEXT,
  stage crm_lead_stage NOT NULL DEFAULT 'novo',
  stage_reason TEXT,
  assigned_to TEXT,
  last_contact_at TIMESTAMPTZ,
  next_followup_at TIMESTAMPTZ,
  estimated_value_brl NUMERIC(12,2),
  related_brand_client_id UUID REFERENCES public.brand_clients(id) ON DELETE SET NULL,
  tags TEXT[] DEFAULT '{}'
);

ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for authenticated" ON public.crm_leads FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_crm_leads_updated_at
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) crm_activities
CREATE TABLE public.crm_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  type crm_activity_type NOT NULL DEFAULT 'note',
  summary TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'
);

ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for authenticated" ON public.crm_activities FOR ALL USING (true) WITH CHECK (true);

-- 3) crm_quotes
CREATE TABLE public.crm_quotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INT NOT NULL DEFAULT 1,
  status crm_quote_status NOT NULL DEFAULT 'draft',
  title TEXT NOT NULL,
  plan_tier TEXT,
  plan_type TEXT,
  monthly_price_brl NUMERIC(12,2) NOT NULL DEFAULT 0,
  override_price_brl NUMERIC(12,2),
  setup_fee_brl NUMERIC(12,2),
  included_deliverables JSONB DEFAULT '{}',
  revenue_share_enabled BOOLEAN NOT NULL DEFAULT false,
  revenue_share_percent NUMERIC(5,2),
  commercial_notes TEXT,
  validity_days INT NOT NULL DEFAULT 7,
  ai_quote_image_url TEXT,
  ai_quote_image_prompt TEXT
);

ALTER TABLE public.crm_quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for authenticated" ON public.crm_quotes FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_crm_quotes_updated_at
  BEFORE UPDATE ON public.crm_quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) crm_quote_influencers
CREATE TABLE public.crm_quote_influencers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.crm_quotes(id) ON DELETE CASCADE,
  influencer_id UUID REFERENCES public.influencers(id) ON DELETE SET NULL,
  influencer_name TEXT NOT NULL,
  niche TEXT,
  followers_simulated INT,
  notes TEXT
);

ALTER TABLE public.crm_quote_influencers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for authenticated" ON public.crm_quote_influencers FOR ALL USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX idx_crm_leads_stage ON public.crm_leads(stage);
CREATE INDEX idx_crm_leads_origin ON public.crm_leads(origin);
CREATE INDEX idx_crm_leads_brand_client ON public.crm_leads(related_brand_client_id);
CREATE INDEX idx_crm_activities_lead ON public.crm_activities(lead_id);
CREATE INDEX idx_crm_quotes_lead ON public.crm_quotes(lead_id);
CREATE INDEX idx_crm_quote_influencers_quote ON public.crm_quote_influencers(quote_id);
