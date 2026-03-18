-- Ensure RLS is enabled
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- Admin-only write access
DO $$
BEGIN
  -- UPDATE
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='subscription_plans' AND policyname='Admins can update subscription plans'
  ) THEN
    CREATE POLICY "Admins can update subscription plans"
    ON public.subscription_plans
    FOR UPDATE
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));
  END IF;

  -- INSERT
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='subscription_plans' AND policyname='Admins can insert subscription plans'
  ) THEN
    CREATE POLICY "Admins can insert subscription plans"
    ON public.subscription_plans
    FOR INSERT
    WITH CHECK (public.is_admin(auth.uid()));
  END IF;

  -- DELETE
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname='public' AND tablename='subscription_plans' AND policyname='Admins can delete subscription plans'
  ) THEN
    CREATE POLICY "Admins can delete subscription plans"
    ON public.subscription_plans
    FOR DELETE
    USING (public.is_admin(auth.uid()));
  END IF;
END $$;

-- Keep updated_at fresh
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_subscription_plans_updated_at'
  ) THEN
    CREATE TRIGGER update_subscription_plans_updated_at
    BEFORE UPDATE ON public.subscription_plans
    FOR EACH ROW
    EXECUTE FUNCTION public.update_subscription_plans_updated_at();
  END IF;
END $$;