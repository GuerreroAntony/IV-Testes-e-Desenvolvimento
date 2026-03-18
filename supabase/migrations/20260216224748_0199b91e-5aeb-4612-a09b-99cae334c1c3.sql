
-- ============================================================
-- PHASE A: Default client + influencer_clients N:N
-- ============================================================

-- 1) Ensure "Influencer OS" default client exists
INSERT INTO public.brand_clients (id, name, contact_email, status)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Influencer OS',
  'system@influenceros.app',
  'active'
)
ON CONFLICT (id) DO NOTHING;

-- 2) Create influencer_clients N:N table
CREATE TABLE IF NOT EXISTS public.influencer_clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(influencer_id, client_id)
);

ALTER TABLE public.influencer_clients ENABLE ROW LEVEL SECURITY;

-- RLS: allow all authenticated reads (admin app)
CREATE POLICY "Allow all reads on influencer_clients"
  ON public.influencer_clients FOR SELECT
  USING (true);

CREATE POLICY "Allow all inserts on influencer_clients"
  ON public.influencer_clients FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow all updates on influencer_clients"
  ON public.influencer_clients FOR UPDATE
  USING (true);

CREATE POLICY "Allow all deletes on influencer_clients"
  ON public.influencer_clients FOR DELETE
  USING (true);

-- 3) Backfill: every existing influencer gets "Influencer OS" as default client
INSERT INTO public.influencer_clients (influencer_id, client_id, role)
SELECT i.id, '00000000-0000-0000-0000-000000000001', 'owner'
FROM public.influencers i
ON CONFLICT (influencer_id, client_id) DO NOTHING;

-- ============================================================
-- PHASE B: Add nullable target_client_id columns
-- ============================================================

-- 4) Add target_client_id to content_items (nullable, no FK constraint to avoid breaking inserts)
ALTER TABLE public.content_items
  ADD COLUMN IF NOT EXISTS target_client_id UUID REFERENCES public.brand_clients(id);

-- 5) Add client_id to content_queue (nullable)
ALTER TABLE public.content_queue
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.brand_clients(id);

-- 6) Update the auto_enqueue trigger function to pass client_id with fallback
CREATE OR REPLACE FUNCTION public.auto_enqueue_content()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if influencer has auto_publish_enabled
  IF EXISTS (
    SELECT 1 FROM public.influencers
    WHERE id = NEW.influencer_id
    AND auto_publish_enabled = true
  ) THEN
    INSERT INTO public.content_queue (content_item_id, influencer_id, platform, status, client_id)
    VALUES (
      NEW.id,
      NEW.influencer_id,
      COALESCE(
        (SELECT auto_publish_provider FROM public.influencers WHERE id = NEW.influencer_id),
        'shareboost'
      ),
      'ready',
      COALESCE(NEW.target_client_id, '00000000-0000-0000-0000-000000000001')
    )
    ON CONFLICT (content_item_id, platform) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Helper function to get default client id
CREATE OR REPLACE FUNCTION public.get_default_client_id()
RETURNS UUID AS $$
BEGIN
  RETURN '00000000-0000-0000-0000-000000000001'::UUID;
END;
$$ LANGUAGE plpgsql IMMUTABLE SET search_path = public;
