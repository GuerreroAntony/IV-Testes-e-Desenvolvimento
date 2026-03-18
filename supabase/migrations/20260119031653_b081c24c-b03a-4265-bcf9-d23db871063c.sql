-- Add deliverables columns to subscription_plans
ALTER TABLE public.subscription_plans 
ADD COLUMN IF NOT EXISTS static_posts_per_month integer DEFAULT 12,
ADD COLUMN IF NOT EXISTS reels_per_month integer DEFAULT 8,
ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT now();

-- Update existing plans with correct values
UPDATE public.subscription_plans SET
  name = 'Starter',
  price_cents = 9900,
  static_posts_per_month = 12,
  reels_per_month = 8,
  description = '12 posts estáticos + 8 reels por mês',
  updated_at = now()
WHERE id = 'basic';

UPDATE public.subscription_plans SET
  name = 'Growth',
  price_cents = 19900,
  static_posts_per_month = 14,
  reels_per_month = 16,
  description = '14 posts estáticos + 16 reels por mês',
  updated_at = now()
WHERE id = 'intermediate';

UPDATE public.subscription_plans SET
  name = 'Pro',
  price_cents = 29900,
  static_posts_per_month = 16,
  reels_per_month = 24,
  description = '16 posts estáticos + 24 reels por mês',
  updated_at = now()
WHERE id = 'advanced';

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_subscription_plans_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_subscription_plans_updated_at ON public.subscription_plans;
CREATE TRIGGER update_subscription_plans_updated_at
BEFORE UPDATE ON public.subscription_plans
FOR EACH ROW
EXECUTE FUNCTION public.update_subscription_plans_updated_at();