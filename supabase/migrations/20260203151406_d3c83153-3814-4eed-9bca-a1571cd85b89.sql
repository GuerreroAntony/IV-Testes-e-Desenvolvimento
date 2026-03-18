
-- =============================================
-- B2B BRAND CLIENTS SYSTEM - STEP 2: RLS & POLICIES
-- =============================================

-- Enable RLS on new tables
ALTER TABLE public.brand_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_credits_ledger ENABLE ROW LEVEL SECURITY;

-- Function to check brand client access (using text comparison for safety)
CREATE OR REPLACE FUNCTION public.is_brand_client(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text = 'brand_client'
  )
$$;

-- Function to get brand client ID for a user
CREATE OR REPLACE FUNCTION public.get_brand_client_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.brand_clients
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Function to calculate credit balance
CREATE OR REPLACE FUNCTION public.get_brand_credit_balance(
  _brand_client_id uuid,
  _credit_type text,
  _cycle_key text DEFAULT NULL
)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(delta), 0)::integer
  FROM public.brand_credits_ledger
  WHERE brand_client_id = _brand_client_id
    AND credit_type::text = _credit_type
    AND (_cycle_key IS NULL OR cycle_key = _cycle_key)
$$;

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION public.update_brand_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_brand_clients_updated_at ON public.brand_clients;
CREATE TRIGGER update_brand_clients_updated_at
  BEFORE UPDATE ON public.brand_clients
  FOR EACH ROW EXECUTE FUNCTION public.update_brand_updated_at();

DROP TRIGGER IF EXISTS update_brand_subscriptions_updated_at ON public.brand_subscriptions;
CREATE TRIGGER update_brand_subscriptions_updated_at
  BEFORE UPDATE ON public.brand_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_brand_updated_at();

-- RLS Policies for brand_plans (public read, admin write)
DROP POLICY IF EXISTS "Anyone can read active plans" ON public.brand_plans;
CREATE POLICY "Anyone can read active plans" ON public.brand_plans
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Admins can manage plans" ON public.brand_plans;
CREATE POLICY "Admins can manage plans" ON public.brand_plans
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- RLS Policies for brand_clients
DROP POLICY IF EXISTS "Admins can manage brand_clients" ON public.brand_clients;
CREATE POLICY "Admins can manage brand_clients" ON public.brand_clients
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Brand clients can view own record" ON public.brand_clients;
CREATE POLICY "Brand clients can view own record" ON public.brand_clients
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for brand_subscriptions
DROP POLICY IF EXISTS "Admins can manage subscriptions" ON public.brand_subscriptions;
CREATE POLICY "Admins can manage subscriptions" ON public.brand_subscriptions
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Brand clients can view own subscription" ON public.brand_subscriptions;
CREATE POLICY "Brand clients can view own subscription" ON public.brand_subscriptions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.brand_clients bc
      WHERE bc.id = brand_client_id AND bc.user_id = auth.uid()
    )
  );

-- RLS Policies for brand_credits_ledger
DROP POLICY IF EXISTS "Admins can manage credits" ON public.brand_credits_ledger;
CREATE POLICY "Admins can manage credits" ON public.brand_credits_ledger
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Brand clients can view own credits" ON public.brand_credits_ledger;
CREATE POLICY "Brand clients can view own credits" ON public.brand_credits_ledger
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.brand_clients bc
      WHERE bc.id = brand_client_id AND bc.user_id = auth.uid()
    )
  );

-- Seed default plans (upsert)
INSERT INTO public.brand_plans (code, name, monthly_price_brl, included_static_posts, included_videos, included_internal_campaign_assets, description) VALUES
  ('BASIC', 'Básico', 497.00, 8, 0, 4, 'Plano inicial com posts estáticos e campanhas internas básicas'),
  ('PRO', 'Profissional', 997.00, 16, 4, 8, 'Plano intermediário com vídeos e mais créditos'),
  ('ELITE', 'Elite', 1997.00, 30, 10, 16, 'Plano completo com máximo de recursos')
ON CONFLICT (code) DO NOTHING;
