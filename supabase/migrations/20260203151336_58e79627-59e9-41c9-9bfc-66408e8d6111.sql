
-- =============================================
-- B2B BRAND CLIENTS SYSTEM - STEP 1: ENUMS AND TABLES
-- =============================================

-- 1) Create enums
DO $$ BEGIN
  CREATE TYPE brand_client_status AS ENUM ('active', 'past_due', 'suspended');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE brand_subscription_status AS ENUM ('active', 'grace', 'suspended');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE brand_credit_type AS ENUM ('static_post', 'video', 'internal_asset');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE influencer_owner_type AS ENUM ('platform', 'brand');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2) brand_plans table (pricing plans)
CREATE TABLE IF NOT EXISTS public.brand_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  monthly_price_brl NUMERIC(10, 2) NOT NULL DEFAULT 0,
  included_static_posts INTEGER NOT NULL DEFAULT 0,
  included_videos INTEGER NOT NULL DEFAULT 0,
  included_internal_campaign_assets INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3) brand_clients table (the brands/companies)
CREATE TABLE IF NOT EXISTS public.brand_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  legal_name TEXT,
  contact_name TEXT,
  contact_email TEXT UNIQUE NOT NULL,
  whatsapp TEXT,
  notes TEXT,
  status brand_client_status DEFAULT 'active',
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4) brand_subscriptions table (active subscriptions)
CREATE TABLE IF NOT EXISTS public.brand_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id UUID REFERENCES public.brand_clients(id) ON DELETE CASCADE NOT NULL,
  plan_id UUID REFERENCES public.brand_plans(id) ON DELETE RESTRICT NOT NULL,
  cycle_start DATE NOT NULL DEFAULT CURRENT_DATE,
  cycle_end DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
  renew_day_of_month INTEGER DEFAULT 1 CHECK (renew_day_of_month >= 1 AND renew_day_of_month <= 28),
  extra_internal_assets INTEGER DEFAULT 0,
  status brand_subscription_status DEFAULT 'active',
  grace_days INTEGER DEFAULT 3,
  days_remaining_cached INTEGER,
  mercadopago_preapproval_id TEXT,
  mercadopago_checkout_url TEXT,
  last_payment_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5) brand_credits_ledger table (credit tracking)
CREATE TABLE IF NOT EXISTS public.brand_credits_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id UUID REFERENCES public.brand_clients(id) ON DELETE CASCADE NOT NULL,
  subscription_id UUID REFERENCES public.brand_subscriptions(id) ON DELETE SET NULL,
  cycle_key TEXT NOT NULL,
  credit_type brand_credit_type NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref_table TEXT,
  ref_id UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 6) Add columns to influencers table (non-breaking)
ALTER TABLE public.influencers 
  ADD COLUMN IF NOT EXISTS owner_type influencer_owner_type DEFAULT 'platform',
  ADD COLUMN IF NOT EXISTS brand_client_id UUID REFERENCES public.brand_clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_available_for_campaigns BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS allow_collabs BOOLEAN DEFAULT false;

-- 7) Add feature flags to settings table
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS b2b_brand_clients_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS b2b_payments_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS b2b_marketplace_collabs_enabled BOOLEAN DEFAULT false;

-- 8) Add brand_client role to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'brand_client';

-- 9) Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_brand_clients_email ON public.brand_clients(contact_email);
CREATE INDEX IF NOT EXISTS idx_brand_clients_status ON public.brand_clients(status);
CREATE INDEX IF NOT EXISTS idx_brand_subscriptions_client ON public.brand_subscriptions(brand_client_id);
CREATE INDEX IF NOT EXISTS idx_brand_subscriptions_status ON public.brand_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_brand_credits_ledger_client ON public.brand_credits_ledger(brand_client_id);
CREATE INDEX IF NOT EXISTS idx_brand_credits_ledger_cycle ON public.brand_credits_ledger(cycle_key);
CREATE INDEX IF NOT EXISTS idx_influencers_owner_type ON public.influencers(owner_type);
CREATE INDEX IF NOT EXISTS idx_influencers_brand_client ON public.influencers(brand_client_id);
