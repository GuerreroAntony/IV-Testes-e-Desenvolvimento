
-- ============================================================
-- FOUNDATION TABLES FOR NEW MODULES (v2 - fixed)
-- All new, isolated, no changes to existing tables
-- ============================================================

-- 1) brand_guides
CREATE TABLE public.brand_guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  version int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  source_type text NOT NULL DEFAULT 'text' CHECK (source_type IN ('pdf', 'text', 'url', 'mixed')),
  raw_text text,
  extracted_rules_json jsonb DEFAULT '{}'::jsonb,
  tone_profile_json jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.brand_guides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Brand users can view own brand guides"
  ON public.brand_guides FOR SELECT USING (true);
CREATE POLICY "Brand users can insert own brand guides"
  ON public.brand_guides FOR INSERT WITH CHECK (true);
CREATE POLICY "Brand users can update own brand guides"
  ON public.brand_guides FOR UPDATE USING (true);

CREATE INDEX idx_brand_guides_client ON public.brand_guides(brand_client_id);

-- 2) creative_assets
CREATE TABLE public.creative_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  owner_user_id uuid,
  scope text NOT NULL DEFAULT 'brand' CHECK (scope IN ('brand', 'creator', 'influencer')),
  influencer_id uuid REFERENCES public.influencers(id) ON DELETE SET NULL,
  asset_type text NOT NULL DEFAULT 'image' CHECK (asset_type IN ('image', 'video', 'audio', 'doc')),
  channel_format text NOT NULL DEFAULT 'generic' CHECK (channel_format IN ('feed', 'story', 'reel', 'ads', 'generic')),
  source text NOT NULL DEFAULT 'upload' CHECK (source IN ('content_factory', 'agency_module', 'upload', 'import')),
  title text,
  tags text[] DEFAULT '{}',
  semantic_summary text,
  file_url text,
  thumb_url text,
  metadata_json jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.creative_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select creative_assets" ON public.creative_assets FOR SELECT USING (true);
CREATE POLICY "Insert creative_assets" ON public.creative_assets FOR INSERT WITH CHECK (true);
CREATE POLICY "Update creative_assets" ON public.creative_assets FOR UPDATE USING (true);
CREATE POLICY "Delete creative_assets" ON public.creative_assets FOR DELETE USING (true);

CREATE INDEX idx_creative_assets_brand ON public.creative_assets(brand_client_id);
CREATE INDEX idx_creative_assets_scope ON public.creative_assets(scope);
CREATE INDEX idx_creative_assets_influencer ON public.creative_assets(influencer_id);
CREATE INDEX idx_creative_assets_tags ON public.creative_assets USING GIN(tags);

-- 3) creative_asset_links
CREATE TABLE public.creative_asset_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  creative_asset_id uuid NOT NULL REFERENCES public.creative_assets(id) ON DELETE CASCADE,
  ref_type text NOT NULL CHECK (ref_type IN ('campaign', 'brief', 'quote', 'other')),
  ref_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.creative_asset_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select creative_asset_links" ON public.creative_asset_links FOR SELECT USING (true);
CREATE POLICY "Insert creative_asset_links" ON public.creative_asset_links FOR INSERT WITH CHECK (true);
CREATE POLICY "Delete creative_asset_links" ON public.creative_asset_links FOR DELETE USING (true);

CREATE INDEX idx_creative_asset_links_asset ON public.creative_asset_links(creative_asset_id);
CREATE INDEX idx_creative_asset_links_ref ON public.creative_asset_links(ref_type, ref_id);

-- 4) client_contract_templates
CREATE TABLE public.client_contract_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  body_template_markdown text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_contract_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select contract_templates" ON public.client_contract_templates FOR SELECT USING (true);
CREATE POLICY "Insert contract_templates" ON public.client_contract_templates FOR INSERT WITH CHECK (true);
CREATE POLICY "Update contract_templates" ON public.client_contract_templates FOR UPDATE USING (true);

-- 5) client_contracts
CREATE TABLE public.client_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.client_contract_templates(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'signed', 'declined')),
  contract_payload_json jsonb DEFAULT '{}'::jsonb,
  rendered_body_markdown text,
  signed_at timestamptz,
  signed_by_name text,
  signed_by_email text,
  signature_type text CHECK (signature_type IN ('typed', 'draw', 'checkbox')),
  signature_hash text,
  created_by_admin_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select client_contracts" ON public.client_contracts FOR SELECT USING (true);
CREATE POLICY "Insert client_contracts" ON public.client_contracts FOR INSERT WITH CHECK (true);
CREATE POLICY "Update client_contracts" ON public.client_contracts FOR UPDATE USING (true);

CREATE INDEX idx_client_contracts_brand ON public.client_contracts(brand_client_id);

-- 6) client_briefs
CREATE TABLE public.client_briefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved')),
  questions_json jsonb DEFAULT '[]'::jsonb,
  answers_json jsonb DEFAULT '{}'::jsonb,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_briefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select client_briefs" ON public.client_briefs FOR SELECT USING (true);
CREATE POLICY "Insert client_briefs" ON public.client_briefs FOR INSERT WITH CHECK (true);
CREATE POLICY "Update client_briefs" ON public.client_briefs FOR UPDATE USING (true);

CREATE INDEX idx_client_briefs_brand ON public.client_briefs(brand_client_id);

-- 7) client_quotes
CREATE TABLE public.client_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  brief_id uuid REFERENCES public.client_briefs(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected')),
  line_items_json jsonb DEFAULT '[]'::jsonb,
  total_brl_cents bigint NOT NULL DEFAULT 0,
  notes text,
  sent_at timestamptz,
  accepted_at timestamptz,
  created_by_admin_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select client_quotes" ON public.client_quotes FOR SELECT USING (true);
CREATE POLICY "Insert client_quotes" ON public.client_quotes FOR INSERT WITH CHECK (true);
CREATE POLICY "Update client_quotes" ON public.client_quotes FOR UPDATE USING (true);

CREATE INDEX idx_client_quotes_brand ON public.client_quotes(brand_client_id);
CREATE INDEX idx_client_quotes_brief ON public.client_quotes(brief_id);

-- 8) influencer_life_modes
CREATE TABLE public.influencer_life_modes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE UNIQUE,
  mode text NOT NULL DEFAULT 'free' CHECK (mode IN ('free', 'assigned')),
  brand_client_id uuid REFERENCES public.brand_clients(id) ON DELETE SET NULL,
  active_brand_guide_id uuid REFERENCES public.brand_guides(id) ON DELETE SET NULL,
  autonomy_level int NOT NULL DEFAULT 0 CHECK (autonomy_level BETWEEN 0 AND 3),
  allowed_channels text[] DEFAULT '{}'::text[],
  quiet_hours_json jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_life_modes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select influencer_life_modes" ON public.influencer_life_modes FOR SELECT USING (true);
CREATE POLICY "Insert influencer_life_modes" ON public.influencer_life_modes FOR INSERT WITH CHECK (true);
CREATE POLICY "Update influencer_life_modes" ON public.influencer_life_modes FOR UPDATE USING (true);

CREATE INDEX idx_influencer_life_modes_influencer ON public.influencer_life_modes(influencer_id);
CREATE INDEX idx_influencer_life_modes_brand ON public.influencer_life_modes(brand_client_id);

-- 9) brand_feature_flags (per-client overrides)
CREATE TABLE public.brand_feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id) ON DELETE CASCADE,
  flag_key text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(brand_client_id, flag_key)
);

ALTER TABLE public.brand_feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Select brand_feature_flags" ON public.brand_feature_flags FOR SELECT USING (true);
CREATE POLICY "Insert brand_feature_flags" ON public.brand_feature_flags FOR INSERT WITH CHECK (true);
CREATE POLICY "Update brand_feature_flags" ON public.brand_feature_flags FOR UPDATE USING (true);
CREATE POLICY "Delete brand_feature_flags" ON public.brand_feature_flags FOR DELETE USING (true);

CREATE INDEX idx_brand_feature_flags_client ON public.brand_feature_flags(brand_client_id);
CREATE INDEX idx_brand_feature_flags_key ON public.brand_feature_flags(flag_key);

-- 10) Global feature flags as new columns on settings (OFF by default)
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS feature_agency_module boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feature_brand_guide boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feature_creative_bank boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feature_contracts boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feature_briefs boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS feature_influencer_life boolean NOT NULL DEFAULT false;

-- 11) updated_at triggers for new tables
CREATE TRIGGER update_brand_guides_updated_at
  BEFORE UPDATE ON public.brand_guides
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_contracts_updated_at
  BEFORE UPDATE ON public.client_contracts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_influencer_life_modes_updated_at
  BEFORE UPDATE ON public.influencer_life_modes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_brand_feature_flags_updated_at
  BEFORE UPDATE ON public.brand_feature_flags
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
