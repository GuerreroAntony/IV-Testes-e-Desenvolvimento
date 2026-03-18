
-- ============================================================
-- CONTENT USAGE EVENTS: Unified idempotent content delivery ledger
-- ============================================================

-- Table to track every content delivery event with idempotency
CREATE TABLE public.content_usage_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.brand_clients(id) ON DELETE SET NULL,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  content_id UUID NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL, -- 'static_post', 'story', 'video'
  subscription_id UUID REFERENCES public.influencer_subscriptions(id) ON DELETE SET NULL,
  cycle_key TEXT NOT NULL, -- e.g. '2026-02'
  event_type TEXT NOT NULL DEFAULT 'delivered', -- 'delivered'
  source TEXT NOT NULL DEFAULT 'unknown', -- 'content_factory', 'video_import', 'campaign', 'backfill'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  -- IDEMPOTENCY: same content can only be debited once per cycle per event type
  CONSTRAINT unique_content_delivery_per_cycle UNIQUE (cycle_key, content_id, event_type)
);

-- Index for fast lookups
CREATE INDEX idx_content_usage_events_influencer ON public.content_usage_events(influencer_id, cycle_key);
CREATE INDEX idx_content_usage_events_client ON public.content_usage_events(client_id, cycle_key);

-- Enable RLS
ALTER TABLE public.content_usage_events ENABLE ROW LEVEL SECURITY;

-- Admin-only access (service role bypasses RLS)
CREATE POLICY "Admins can manage content_usage_events"
  ON public.content_usage_events
  FOR ALL
  USING (public.is_admin(auth.uid()));

-- Brand clients can view their own events  
CREATE POLICY "Brand clients can view their content_usage_events"
  ON public.content_usage_events
  FOR SELECT
  USING (
    client_id = public.get_brand_client_id(auth.uid())
  );

-- ============================================================
-- CENTRALIZED DEBIT FUNCTION: debit_content_delivery
-- Idempotent: if already debited for this content+cycle, returns false (no double-debit)
-- ============================================================
CREATE OR REPLACE FUNCTION public.debit_content_delivery(
  _content_id UUID,
  _influencer_id UUID,
  _content_type TEXT,  -- 'FeedPost' | 'Story' | 'VideoShort' or 'static_post' | 'story' | 'video'
  _source TEXT DEFAULT 'unknown',
  _client_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _credit_type TEXT;
  _cycle_key TEXT;
  _sub RECORD;
  _already_exists BOOLEAN;
  _event_id UUID;
BEGIN
  -- 1) Normalize content type to credit type
  _credit_type := CASE _content_type
    WHEN 'FeedPost' THEN 'static_post'
    WHEN 'Story' THEN 'story'
    WHEN 'VideoShort' THEN 'video'
    WHEN 'static_post' THEN 'static_post'
    WHEN 'story' THEN 'story'
    WHEN 'video' THEN 'video'
    ELSE 'static_post'
  END;

  -- 2) Get active subscription for cycle_key
  SELECT id, cycle_start INTO _sub
  FROM public.influencer_subscriptions
  WHERE influencer_id = _influencer_id
    AND status = 'active'
  LIMIT 1;

  IF _sub IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'NO_ACTIVE_SUBSCRIPTION',
      'message', 'Influenciador sem plano ativo'
    );
  END IF;

  _cycle_key := to_char(_sub.cycle_start, 'YYYY-MM');

  -- 3) Try to insert usage event (idempotent via unique constraint)
  BEGIN
    INSERT INTO public.content_usage_events (
      client_id, influencer_id, content_id, content_type,
      subscription_id, cycle_key, event_type, source
    ) VALUES (
      _client_id, _influencer_id, _content_id, _credit_type,
      _sub.id, _cycle_key, 'delivered', _source
    )
    RETURNING id INTO _event_id;
  EXCEPTION WHEN unique_violation THEN
    -- Already debited for this content in this cycle
    RETURN jsonb_build_object(
      'success', false,
      'reason', 'ALREADY_DEBITED',
      'message', 'Conteúdo já foi contabilizado neste ciclo'
    );
  END;

  -- 4) Debit from influencer_credits_ledger
  INSERT INTO public.influencer_credits_ledger (
    influencer_id, subscription_id, credit_type, delta,
    cycle_key, reason, origin, ref_table, ref_id
  ) VALUES (
    _influencer_id, _sub.id, _credit_type, -1,
    _cycle_key, 'Entrega: ' || _credit_type || ' (' || _source || ')',
    'content_delivery', 'content_usage_events', _event_id
  );

  RETURN jsonb_build_object(
    'success', true,
    'event_id', _event_id,
    'credit_type', _credit_type,
    'cycle_key', _cycle_key
  );
END;
$$;
