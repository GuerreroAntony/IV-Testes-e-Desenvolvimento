-- Add billing fields to influencers table (some already exist, adding missing ones)
ALTER TABLE public.influencers
ADD COLUMN IF NOT EXISTS billing_method text DEFAULT 'wallet',
ADD COLUMN IF NOT EXISTS last_billing_date timestamptz,
ADD COLUMN IF NOT EXISTS next_billing_date timestamptz;

-- Create user_wallets table for R$ balance tracking
CREATE TABLE IF NOT EXISTS public.user_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  balance_cents integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_wallets
CREATE POLICY "Users can view their own wallet"
ON public.user_wallets FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage wallets"
ON public.user_wallets FOR ALL
USING (true)
WITH CHECK (true);

-- Create wallet_transactions table for R$ transactions history
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  influencer_id uuid REFERENCES public.influencers(id),
  amount_cents integer NOT NULL,
  balance_after_cents integer NOT NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('credit', 'debit', 'subscription', 'refund')),
  description text NOT NULL,
  reference_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

-- RLS policies for wallet_transactions
CREATE POLICY "Users can view their own transactions"
ON public.wallet_transactions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage transactions"
ON public.wallet_transactions FOR ALL
USING (true)
WITH CHECK (true);

-- Create subscription_plans reference table
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  price_cents integer NOT NULL,
  posts_per_week integer NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- Public read access for plans
CREATE POLICY "Anyone can view plans"
ON public.subscription_plans FOR SELECT
USING (true);

-- Insert default plans
INSERT INTO public.subscription_plans (id, name, price_cents, posts_per_week, description)
VALUES 
  ('basic', 'Básico', 4900, 1, '1 post por semana'),
  ('intermediate', 'Intermediário', 12900, 3, '3 posts por semana'),
  ('advanced', 'Avançado', 29900, 7, 'Postagem diária')
ON CONFLICT (id) DO UPDATE SET
  price_cents = EXCLUDED.price_cents,
  posts_per_week = EXCLUDED.posts_per_week;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON public.wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_influencer_id ON public.wallet_transactions(influencer_id);
CREATE INDEX IF NOT EXISTS idx_influencers_subscription_status ON public.influencers(subscription_status);
CREATE INDEX IF NOT EXISTS idx_influencers_next_billing ON public.influencers(next_billing_date);