-- ============================================================
-- FULL SCHEMA DUMP - AI Influencer Hub
-- Generated: 2026-03-17
-- Source: Lovable Cloud (Supabase project xsnctpdzlffqhvzauxnf)
-- ============================================================

-- ============================================================
-- 1. ENUMS
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('admin', 'brand_viewer', 'creator', 'advertiser', 'brand_client');
CREATE TYPE public.brand_client_status AS ENUM ('active', 'past_due', 'suspended');
CREATE TYPE public.brand_credit_type AS ENUM ('static_post', 'video', 'internal_asset', 'story');
CREATE TYPE public.brand_subscription_status AS ENUM ('active', 'grace', 'suspended');
CREATE TYPE public.campaign_status_type AS ENUM ('Draft', 'Active', 'Completed', 'Paused', 'Generated', 'Running');
CREATE TYPE public.character_category AS ENUM ('mascot', 'alien', 'cartoon', 'educational', 'kids', 'fantasy', 'animal', 'sci-fi', 'brand_character', 'custom');
CREATE TYPE public.character_profile_status AS ENUM ('draft', 'active', 'archived');
CREATE TYPE public.content_objective_type AS ENUM ('growth', 'engagement', 'relationship', 'authority', 'conversion');
CREATE TYPE public.content_status_type AS ENUM ('Draft', 'Approved', 'Scheduled', 'Published', 'Failed');
CREATE TYPE public.content_type AS ENUM ('FeedPost', 'Story', 'ReplySuggestion', 'Birthday', 'VideoShort');
CREATE TYPE public.crm_activity_type AS ENUM ('call', 'whatsapp', 'email', 'meeting', 'note', 'status_change');
CREATE TYPE public.crm_lead_interest AS ENUM ('influencer_virtual', 'gemeo_digital', 'campanha', 'b2b_marca');
CREATE TYPE public.crm_lead_origin AS ENUM ('waitlist', 'manual', 'inbound', 'referral');
CREATE TYPE public.crm_lead_stage AS ENUM ('novo', 'contato_feito', 'qualificado', 'proposta_enviada', 'negociacao', 'aprovado', 'virou_cliente', 'perdido');
CREATE TYPE public.crm_quote_status AS ENUM ('draft', 'sent', 'approved', 'rejected');
CREATE TYPE public.event_type AS ENUM ('PersonaGenerated', 'ContentGenerated', 'Scheduled', 'Published', 'ReplyPosted', 'Paused', 'Error', 'GenderResolved', 'ProfilePhotoGenerated', 'VisualBackfilled', 'LoginAttempt', 'TimezoneResolved', 'VisualPromptAdjusted', 'AutomationBlocked', 'StoryTextSanitized', 'IdentityPackGenerated', 'PublishQueued', 'PublishSuccess', 'PublishFailed', 'CredentialsCreated', 'CredentialsUpdated', 'CredentialsViewed');
CREATE TYPE public.influencer_credit_type AS ENUM ('static_post', 'story', 'video', 'internal_asset');
CREATE TYPE public.influencer_owner_type AS ENUM ('platform', 'brand');
CREATE TYPE public.influencer_status_type AS ENUM ('Active', 'Paused', 'Archived');
CREATE TYPE public.influencer_type AS ENUM ('human', 'hybrid', 'character');
CREATE TYPE public.intent_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE public.intent_status AS ENUM ('pending', 'approved', 'executing', 'executed', 'failed', 'cancelled', 'expired');
CREATE TYPE public.intent_type AS ENUM ('INTENT_REPLY_DM', 'INTENT_REPLY_COMMENT', 'INTENT_REPLY_STORY_MENTION', 'INTENT_THANK_FOLLOW', 'INTENT_THANK_ENGAGEMENT', 'INTENT_WELCOME_DM', 'INTENT_PUBLISH_FEED', 'INTENT_PUBLISH_STORY', 'INTENT_PUBLISH_REEL', 'INTENT_HIDE_COMMENT', 'INTENT_DELETE_COMMENT', 'INTENT_ESCALATE_TO_HUMAN');
CREATE TYPE public.interaction_trigger_type AS ENUM ('post_like', 'story_like', 'story_view', 'new_follow', 'unfollow', 'dm_received', 'comment_received', 'mention', 'story_reply', 'reel_like', 'reel_comment');
CREATE TYPE public.niche_type AS ENUM ('Food', 'Fitness', 'Parenthood', 'Fashion', 'Lifestyle', 'Beauty', 'Travel', 'Tech', 'Education', 'Business', 'Finance', 'Gaming', 'Humor', 'Wellness', 'Pets', 'Religion', 'DIY');
CREATE TYPE public.posting_frequency_type AS ENUM ('Daily', '5xWeek', '3xWeek', 'Weekly');
CREATE TYPE public.publish_pipeline_status AS ENUM ('NotConnected', 'ReadyToSend', 'SentToPublisher', 'Published');
CREATE TYPE public.risk_level_type AS ENUM ('Low', 'Medium', 'High');
CREATE TYPE public.suggested_action_type AS ENUM ('reply_dm', 'thank_like', 'follow_back', 'ignore', 'escalate', 'reply_comment', 'like_back', 'view_profile', 'send_welcome_dm', 'add_to_close_friends');

-- ============================================================
-- 2. TABLES
-- ============================================================

CREATE TABLE public.access_control (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  password_hash text NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.activity_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid,
  event_type public.event_type NOT NULL,
  message text,
  payload jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_feature_flags (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  flag_key text NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  description text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_email text NOT NULL,
  role text NOT NULL DEFAULT 'admin'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.analytics_sync_queue (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  run_at TIMESTAMPTZ NOT NULL,
  run_at_bucket text NOT NULL DEFAULT ''::text,
  reason text NOT NULL DEFAULT 'post_publish'::text,
  status text NOT NULL DEFAULT 'pending'::text,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.angelica_daily_outbox (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  date date NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  last_error text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.angelica_system_identity (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  handle text NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.auth_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  session_token_hash text NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hint text,
  user_agent_hint text,
  user_email text
);

CREATE TABLE public.b2c_credit_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  campaign_id uuid,
  transaction_type text NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  description text NOT NULL,
  cost_breakdown jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.brand_clients (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  legal_name text,
  contact_name text,
  contact_email text NOT NULL,
  whatsapp text,
  notes text,
  status public.brand_client_status DEFAULT 'active'::brand_client_status,
  user_id uuid,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  logo_url text
);

CREATE TABLE public.brand_credits_ledger (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  subscription_id uuid,
  cycle_key text NOT NULL,
  credit_type public.brand_credit_type NOT NULL,
  delta INTEGER NOT NULL,
  reason text NOT NULL,
  ref_table text,
  ref_id uuid,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.brand_feature_flags (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  flag_key text NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.brand_guides (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft'::text,
  source_type text NOT NULL DEFAULT 'text'::text,
  raw_text text,
  extracted_rules_json jsonb DEFAULT '{}'::jsonb,
  tone_profile_json jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.brand_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  monthly_price_brl numeric NOT NULL DEFAULT 0,
  included_static_posts INTEGER NOT NULL DEFAULT 0,
  included_videos INTEGER NOT NULL DEFAULT 0,
  included_internal_campaign_assets INTEGER NOT NULL DEFAULT 0,
  description text,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  tier text,
  content_type text,
  monthly_stories INTEGER DEFAULT 0,
  campaign_revenue_share_percent INTEGER DEFAULT 40,
  display_order INTEGER DEFAULT 100,
  weekly_posts INTEGER DEFAULT 3,
  weekly_stories INTEGER DEFAULT 5,
  weekly_videos INTEGER DEFAULT 2
);

CREATE TABLE public.brand_subscriptions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  cycle_start date NOT NULL DEFAULT CURRENT_DATE,
  cycle_end date NOT NULL DEFAULT (CURRENT_DATE + '30 days'::interval),
  renew_day_of_month INTEGER DEFAULT 1,
  extra_internal_assets INTEGER DEFAULT 0,
  status public.brand_subscription_status DEFAULT 'active'::brand_subscription_status,
  grace_days INTEGER DEFAULT 3,
  days_remaining_cached INTEGER,
  mercadopago_preapproval_id text,
  mercadopago_checkout_url text,
  last_payment_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  agreed_monthly_price numeric,
  revenue_share_percent INTEGER,
  commercial_notes text,
  is_legacy BOOLEAN DEFAULT false
);

CREATE TABLE public.brand_users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  brand_id uuid NOT NULL,
  can_view_active BOOLEAN NOT NULL DEFAULT true,
  can_view_ended BOOLEAN NOT NULL DEFAULT true,
  invited_by text,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE public.brands (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_url text,
  description text,
  website text,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.campaign_asset_influencers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_asset_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  action_instruction text,
  expression_instruction text,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.campaign_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  brand_client_id uuid NOT NULL,
  format text NOT NULL,
  aspect_ratio text DEFAULT '1:1'::text,
  status text NOT NULL DEFAULT 'preview'::text,
  image_url text,
  caption_text text,
  retries_text INTEGER NOT NULL DEFAULT 0,
  retries_visual INTEGER NOT NULL DEFAULT 0,
  content_item_id uuid,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  approved_at TIMESTAMPTZ
);

CREATE TABLE public.campaign_influencers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  content_generated_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  owner_approval_status text DEFAULT 'not_required'::text,
  owner_approved_at TIMESTAMPTZ,
  owner_rejected_at TIMESTAMPTZ,
  rejection_reason text,
  token_cost INTEGER DEFAULT 0,
  owner_revenue INTEGER DEFAULT 0,
  revenue_paid_at TIMESTAMPTZ,
  advertiser_approval_status text DEFAULT 'pending'::text,
  advertiser_approved_at TIMESTAMPTZ,
  cost_cents INTEGER DEFAULT 0
);

CREATE TABLE public.campaign_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  influencer_id uuid,
  platform text NOT NULL DEFAULT 'instagram'::text,
  content_generated INTEGER DEFAULT 0,
  content_published INTEGER DEFAULT 0,
  posts_published INTEGER DEFAULT 0,
  reels_published INTEGER DEFAULT 0,
  stories_published INTEGER DEFAULT 0,
  impressions BIGINT DEFAULT 0,
  reach BIGINT DEFAULT 0,
  likes BIGINT DEFAULT 0,
  comments BIGINT DEFAULT 0,
  shares BIGINT DEFAULT 0,
  saves BIGINT DEFAULT 0,
  engagement_rate numeric DEFAULT 0,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.campaign_wallet_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  campaign_id uuid NOT NULL,
  amount_cents INTEGER NOT NULL,
  balance_after_cents INTEGER NOT NULL,
  transaction_type text NOT NULL,
  description text NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.campaigns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  objective text,
  cta text,
  start_date date,
  end_date date,
  status public.campaign_status_type NOT NULL DEFAULT 'Draft'::campaign_status_type,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  campaign_language_mode text DEFAULT 'PerInfluencer'::text,
  brand_name text,
  campaign_prompt text,
  key_messages text,
  do_not_say text,
  use_influencer_in_art BOOLEAN NOT NULL DEFAULT true,
  use_influencer_name_in_text BOOLEAN NOT NULL DEFAULT true,
  language text DEFAULT 'pt-BR'::text,
  generated_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  brand_description text,
  brand_segment text,
  target_audience text,
  brand_differentials text,
  brand_tone text,
  brand_website text,
  brand_logo_url text,
  brand_product_images jsonb DEFAULT '[]'::jsonb,
  strategic_notes text,
  brand_id uuid,
  brand_type text DEFAULT 'unknown'::text,
  brand_keywords text,
  posts_per_influencer INTEGER NOT NULL DEFAULT 1,
  reels_per_influencer INTEGER NOT NULL DEFAULT 1,
  stories_enabled BOOLEAN NOT NULL DEFAULT true,
  stories_per_influencer INTEGER NOT NULL DEFAULT 2,
  publish_frequency text NOT NULL DEFAULT 'campaign_period'::text,
  publish_days TEXT[],
  campaign_type text NOT NULL DEFAULT 'internal'::text,
  b2c_company_description text,
  b2c_company_images jsonb DEFAULT '[]'::jsonb,
  b2c_external_links jsonb DEFAULT '[]'::jsonb,
  b2c_generation_count INTEGER NOT NULL DEFAULT 0,
  b2c_content_validated BOOLEAN DEFAULT false,
  b2c_validation_error text,
  b2c_user_id uuid,
  b2c_internal_prompt text,
  total_cost_cents INTEGER DEFAULT 0,
  reserved_cost_cents INTEGER DEFAULT 0,
  charged_cost_cents INTEGER DEFAULT 0,
  advertiser_approval_status text DEFAULT 'pending'::text,
  advertiser_approved_at TIMESTAMPTZ,
  influencer_approval_status text DEFAULT 'pending'::text,
  influencer_approved_at TIMESTAMPTZ,
  influencer_rejected_at TIMESTAMPTZ,
  influencer_rejection_reason text,
  owner_brand_client_id uuid
);

CREATE TABLE public.character_episode_memory (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  character_profile_id uuid NOT NULL,
  episode_title text,
  premise text,
  conflict text,
  resolution text,
  canon_notes text,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.character_generation_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  character_profile_id uuid NOT NULL,
  job_type text NOT NULL,
  prompt_input_json jsonb DEFAULT '{}'::jsonb,
  output_json jsonb DEFAULT '{}'::jsonb,
  status text DEFAULT 'pending'::text,
  error text,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.character_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  character_name text NOT NULL,
  internal_name text,
  category public.character_category NOT NULL DEFAULT 'cartoon'::character_category,
  short_description text,
  public_bio text,
  universe_name text,
  backstory text,
  language text DEFAULT 'pt-BR'::text,
  audience text,
  personality_json jsonb DEFAULT '{}'::jsonb,
  visual_identity_json jsonb DEFAULT '{}'::jsonb,
  style_lock_json jsonb DEFAULT '{"style_lock": true, "palette_lock": true, "clothing_lock": true, "accessory_lock": true, "rendering_mode": "2D premium cartoon", "expression_bias": "neutral", "proportion_lock": true}'::jsonb,
  story_universe_json jsonb DEFAULT '{}'::jsonb,
  content_modes_json jsonb DEFAULT '[]'::jsonb,
  continuity_preset text DEFAULT 'ultra_consistent'::text,
  continuity_controls_json jsonb DEFAULT '{"preserve_colors": true, "preserve_outfit": true, "preserve_line_style": true, "preserve_silhouette": true, "preserve_proportions": true, "allow_prop_variations": true, "preserve_rendering_style": true, "allow_seasonal_variations": false, "preserve_expression_range": true, "allow_expressive_variations": false}'::jsonb,
  identity_prompt text,
  advanced_settings_json jsonb DEFAULT '{}'::jsonb,
  status public.character_profile_status DEFAULT 'draft'::character_profile_status,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.character_reference_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  character_profile_id uuid NOT NULL,
  asset_type text NOT NULL,
  file_url text NOT NULL,
  sort_order INTEGER DEFAULT 0,
  metadata_json jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.character_scene_memory (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  character_profile_id uuid NOT NULL,
  scene_type text,
  scene_summary text,
  cast_json jsonb DEFAULT '[]'::jsonb,
  wardrobe_json jsonb DEFAULT '{}'::jsonb,
  location_json jsonb DEFAULT '{}'::jsonb,
  continuity_notes text,
  generated_assets_json jsonb DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.client_briefs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text,
  questions_json jsonb DEFAULT '[]'::jsonb,
  answers_json jsonb DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.client_contract_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL,
  title text NOT NULL,
  body_template_markdown text NOT NULL DEFAULT ''::text,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.client_contracts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  template_id uuid,
  status text NOT NULL DEFAULT 'draft'::text,
  contract_payload_json jsonb DEFAULT '{}'::jsonb,
  rendered_body_markdown text,
  signed_at TIMESTAMPTZ,
  signed_by_name text,
  signed_by_email text,
  signature_type text,
  signature_hash text,
  created_by_admin_user_id uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.client_quotes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  brief_id uuid,
  status text NOT NULL DEFAULT 'draft'::text,
  line_items_json jsonb DEFAULT '[]'::jsonb,
  total_brl_cents BIGINT NOT NULL DEFAULT 0,
  notes text,
  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  created_by_admin_user_id uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.content_decision_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  preferred_days TEXT[] DEFAULT ARRAY['monday'::text, 'tuesday'::text, 'wednesday'::text, 'thursday'::text, 'friday'::text],
  avoid_days TEXT[] DEFAULT ARRAY[]::text[],
  peak_hours_start time DEFAULT '08:00:00'::time without time zone,
  peak_hours_end time DEFAULT '21:00:00'::time without time zone,
  feed_posts_per_week INTEGER DEFAULT 5,
  stories_per_day INTEGER DEFAULT 2,
  reels_per_week INTEGER DEFAULT 2,
  feed_objective text DEFAULT 'engagement'::text,
  story_objective text DEFAULT 'relationship'::text,
  reel_objective text DEFAULT 'growth'::text,
  educational_percent INTEGER DEFAULT 30,
  personal_percent INTEGER DEFAULT 25,
  promotional_percent INTEGER DEFAULT 15,
  entertainment_percent INTEGER DEFAULT 30,
  holiday_posting BOOLEAN DEFAULT true,
  weekend_posting BOOLEAN DEFAULT true,
  birthday_special_content BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.content_generation_audits (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  influencer_id uuid NOT NULL,
  influencer_handle text,
  influencer_name text,
  generation_type text NOT NULL DEFAULT 'manual'::text,
  content_id uuid,
  step text NOT NULL,
  source_images jsonb DEFAULT '[]'::jsonb,
  selected_base_image text,
  prompt_parts jsonb DEFAULT '{}'::jsonb,
  final_prompt text,
  provider text,
  model text,
  seed text,
  params jsonb DEFAULT '{}'::jsonb,
  output_image_url text,
  output_text text,
  error text,
  meta jsonb DEFAULT '{}'::jsonb
);

CREATE TABLE public.content_item_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL,
  platform text NOT NULL DEFAULT 'instagram'::text,
  shareboost_profile_id text,
  shareboost_post_ref text,
  published_at TIMESTAMPTZ,
  reach INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  engagement_rate numeric NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'shareboost_statistics'::text,
  metrics_availability text NOT NULL DEFAULT 'processing'::text,
  content_type text,
  match_method text,
  match_confidence INTEGER
);

CREATE TABLE public.content_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  type public.content_type NOT NULL,
  topic text,
  hook_a text,
  hook_b text,
  caption_v1 text,
  caption_v2 text,
  caption_v3 text,
  media_prompt text,
  hashtags text,
  cta text,
  status public.content_status_type NOT NULL DEFAULT 'Draft'::content_status_type,
  scheduled_window_start time,
  scheduled_window_end time,
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  campaign_id uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  day_key text,
  format_type text,
  timezone text DEFAULT 'America/Sao_Paulo'::text,
  publish_pipeline_status text DEFAULT 'NotConnected'::text,
  language text DEFAULT 'pt-BR'::text,
  locale_notes text,
  visual_status text DEFAULT 'None'::text,
  visual_asset_url text,
  visual_asset_type text DEFAULT 'Image'::text,
  visual_provider text DEFAULT 'None'::text,
  visual_error text,
  needs_approval BOOLEAN DEFAULT false,
  approval_status text DEFAULT 'AutoApproved'::text,
  format text DEFAULT 'StaticPhoto'::text,
  caption_target_chars INTEGER,
  script_target_chars INTEGER,
  shot_list text,
  overlays text,
  includes_creator_face BOOLEAN DEFAULT false,
  visual_prompt text,
  visual_reference_url text,
  visual_seed INTEGER,
  visual_rules_version INTEGER DEFAULT 1,
  media_prompt_final text,
  story_rules_version INTEGER DEFAULT 2,
  identity_rules_version INTEGER DEFAULT 2,
  video_asset_url text,
  video_status text DEFAULT 'None'::text,
  video_duration_seconds INTEGER,
  video_error text,
  visual_locked BOOLEAN DEFAULT false,
  visual_locked_at TIMESTAMPTZ,
  video_scenes jsonb,
  video_music_style text,
  platform_targets TEXT[] DEFAULT ARRAY['Instagram Reels'::text],
  source_type text DEFAULT 'generated'::text,
  advertiser_approval_status text DEFAULT 'pending'::text,
  advertiser_approved_at TIMESTAMPTZ,
  text_revision_count INTEGER DEFAULT 0,
  text_revision_notes text,
  is_watermarked BOOLEAN DEFAULT true,
  voice_audio_url text,
  voice_status text DEFAULT 'None'::text,
  video_mode text,
  parent_content_id uuid,
  video_script_text text,
  video_audio_duration_ms INTEGER,
  content_source text DEFAULT 'organic'::text,
  target_client_id uuid,
  is_backlog BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE public.content_queue (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  platform text NOT NULL DEFAULT 'shareboost'::text,
  status text NOT NULL DEFAULT 'ready'::text,
  scheduled_for TIMESTAMPTZ,
  priority INTEGER NOT NULL DEFAULT 0,
  publish_job_id uuid,
  error_message text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  client_id uuid
);

CREATE TABLE public.content_usage_events (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  influencer_id uuid NOT NULL,
  content_id uuid NOT NULL,
  content_type text NOT NULL,
  subscription_id uuid,
  cycle_key text NOT NULL,
  event_type text NOT NULL DEFAULT 'delivered'::text,
  source text NOT NULL DEFAULT 'unknown'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.creative_asset_links (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid,
  creative_asset_id uuid NOT NULL,
  ref_type text NOT NULL,
  ref_id uuid NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.creative_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid,
  owner_user_id uuid,
  scope text NOT NULL DEFAULT 'brand'::text,
  influencer_id uuid,
  asset_type text NOT NULL DEFAULT 'image'::text,
  channel_format text NOT NULL DEFAULT 'generic'::text,
  source text NOT NULL DEFAULT 'upload'::text,
  title text,
  tags TEXT[] DEFAULT '{}'::text[],
  semantic_summary text,
  file_url text,
  thumb_url text,
  metadata_json jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'preview'::text,
  approved_at TIMESTAMPTZ
);

CREATE TABLE public.crm_activities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  type public.crm_activity_type NOT NULL DEFAULT 'note'::crm_activity_type,
  summary text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb
);

CREATE TABLE public.crm_leads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  origin public.crm_lead_origin NOT NULL DEFAULT 'manual'::crm_lead_origin,
  full_name text NOT NULL,
  company_name text,
  email text,
  phone_whatsapp text,
  instagram_handle text,
  interested_in public.crm_lead_interest,
  notes text,
  stage public.crm_lead_stage NOT NULL DEFAULT 'novo'::crm_lead_stage,
  stage_reason text,
  assigned_to text,
  last_contact_at TIMESTAMPTZ,
  next_followup_at TIMESTAMPTZ,
  estimated_value_brl numeric,
  related_brand_client_id uuid,
  tags TEXT[] DEFAULT '{}'::text[]
);

CREATE TABLE public.crm_quote_influencers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL,
  influencer_id uuid,
  influencer_name text NOT NULL,
  niche text,
  followers_simulated INTEGER,
  notes text
);

CREATE TABLE public.crm_quotes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  status public.crm_quote_status NOT NULL DEFAULT 'draft'::crm_quote_status,
  title text NOT NULL,
  plan_tier text,
  plan_type text,
  monthly_price_brl numeric NOT NULL DEFAULT 0,
  override_price_brl numeric,
  setup_fee_brl numeric,
  included_deliverables jsonb DEFAULT '{}'::jsonb,
  revenue_share_enabled BOOLEAN NOT NULL DEFAULT false,
  revenue_share_percent numeric,
  commercial_notes text,
  validity_days INTEGER NOT NULL DEFAULT 7,
  ai_quote_image_url text,
  ai_quote_image_prompt text
);

CREATE TABLE public.diagnostics_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  summary_status text NOT NULL DEFAULT 'pending'::text,
  results_json jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.follower_memory (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  external_user_id text NOT NULL,
  external_username text,
  display_name text,
  profile_url text,
  follower_count INTEGER,
  following_count INTEGER,
  is_verified BOOLEAN DEFAULT false,
  is_business BOOLEAN DEFAULT false,
  relationship_status text DEFAULT 'follower'::text,
  total_interactions INTEGER DEFAULT 0,
  last_interaction_at TIMESTAMPTZ,
  engagement_score INTEGER DEFAULT 0,
  tags TEXT[] DEFAULT ARRAY[]::text[],
  notes text,
  is_potential_collaborator BOOLEAN DEFAULT false,
  is_brand BOOLEAN DEFAULT false,
  is_spam BOOLEAN DEFAULT false,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.heygen_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  source_image_url text NOT NULL,
  source_audio_url text,
  asset_type text NOT NULL DEFAULT 'image'::text,
  heygen_talking_photo_id text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.heygen_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  content_item_id uuid,
  mode text NOT NULL DEFAULT 'AUTO'::text,
  status text NOT NULL DEFAULT 'queued'::text,
  heygen_video_id text,
  heygen_job_id text,
  talking_photo_id text,
  look_id text,
  motion_id text,
  output_video_url text,
  error_message text,
  fallback_count INTEGER NOT NULL DEFAULT 0,
  risk_score INTEGER NOT NULL DEFAULT 0,
  request_payload jsonb,
  response_payload jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  video_engine text DEFAULT 'heygen'::text,
  campaign_id uuid,
  operation_id text
);

CREATE TABLE public.heygen_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  heygen_avatar_group_id text,
  training_status text NOT NULL DEFAULT 'not_started'::text,
  last_trained_at TIMESTAMPTZ,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.heygen_prompts_global (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key text NOT NULL,
  value text NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.identity_similarity_audit (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  influencer_id uuid NOT NULL,
  anchor_face_url text NOT NULL,
  candidate_image_url text NOT NULL,
  face_detected_anchor BOOLEAN DEFAULT true,
  face_detected_candidate BOOLEAN DEFAULT true,
  number_of_faces_detected_candidate INTEGER DEFAULT 1,
  face_bbox_anchor jsonb,
  face_bbox_candidate jsonb,
  embedding_model_name text DEFAULT 'gemini-2.5-pro'::text,
  embedding_model_version text,
  preprocess_steps jsonb,
  similarity_raw numeric,
  similarity_final numeric NOT NULL,
  threshold_used numeric NOT NULL DEFAULT 0.92,
  feature_scores jsonb,
  decision text NOT NULL,
  rejection_reason text,
  image_hash_anchor text,
  image_hash_candidate text,
  source_function text,
  content_id uuid,
  job_id uuid,
  analysis_text text
);

CREATE TABLE public.influencer_agent_memory (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  ultimo_post jsonb,
  ultimo_restaurante text,
  ultima_marca_usada text,
  ultima_viagem text,
  ultimo_evento text,
  memoria_eventos jsonb DEFAULT '[]'::jsonb,
  contexto_narrativo text,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_agents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'inactive'::text,
  autonomy_level INTEGER NOT NULL DEFAULT 50,
  mode text NOT NULL DEFAULT 'free'::text,
  brand_client_id uuid,
  active_brand_guide_id uuid,
  personality_snapshot jsonb,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  nome text NOT NULL,
  categoria text NOT NULL DEFAULT 'produto'::text,
  marca text,
  contexto_de_uso text,
  tipo_de_conteudo text,
  prioridade INTEGER NOT NULL DEFAULT 5,
  campanha_ativa BOOLEAN NOT NULL DEFAULT false,
  asset_url text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  descricao text
);

CREATE TABLE public.influencer_channels (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  channel text NOT NULL,
  direction text NOT NULL DEFAULT 'inbound'::text,
  sender_name text,
  message_text text NOT NULL,
  simulated BOOLEAN NOT NULL DEFAULT true,
  response_text text,
  responded_at TIMESTAMPTZ,
  decision_log_id uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_clients (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  client_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'owner'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_content_schedule (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  subscription_id uuid,
  scheduled_for TIMESTAMPTZ NOT NULL,
  content_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  delivered_content_item_id uuid,
  skip_reason text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_creative_memory (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  content_item_id uuid NOT NULL,
  body_direction text NOT NULL,
  framing_type text NOT NULL,
  dominant_emotion text NOT NULL,
  text_structure text NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_credentials (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  gmail_email text,
  gmail_password_encrypted text,
  instagram_username text,
  instagram_password_encrypted text,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  birth_date date,
  birth_date_source text DEFAULT 'manual'::text,
  birthday_post_last_year INTEGER,
  birthday_timezone text
);

CREATE TABLE public.influencer_credits_ledger (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  subscription_id uuid,
  credit_type public.influencer_credit_type NOT NULL,
  delta INTEGER NOT NULL,
  cycle_key text NOT NULL,
  reason text NOT NULL,
  origin text NOT NULL DEFAULT 'manual'::text,
  ref_table text,
  ref_id uuid,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_daily_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  task_date date NOT NULL DEFAULT CURRENT_DATE,
  task_type text NOT NULL DEFAULT 'suggestion'::text,
  title text NOT NULL,
  description text,
  channel text,
  status text NOT NULL DEFAULT 'pending'::text,
  mode text NOT NULL DEFAULT 'free'::text,
  brand_client_id uuid,
  metadata_json jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_decision_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  decision_type text NOT NULL,
  trigger_source text,
  context_summary text,
  decision text NOT NULL,
  justification text,
  suggested_action text,
  simulated BOOLEAN NOT NULL DEFAULT true,
  executed BOOLEAN NOT NULL DEFAULT false,
  metadata_json jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_life_modes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  mode text NOT NULL DEFAULT 'free'::text,
  brand_client_id uuid,
  active_brand_guide_id uuid,
  autonomy_level INTEGER NOT NULL DEFAULT 0,
  allowed_channels TEXT[] DEFAULT '{}'::text[],
  quiet_hours_json jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_memory_long (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  category text NOT NULL DEFAULT 'general'::text,
  summary text NOT NULL,
  evidence_refs jsonb,
  importance INTEGER DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_memory_short (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  memory_type text NOT NULL DEFAULT 'context'::text,
  content text NOT NULL,
  source text,
  relevance_score numeric DEFAULT 1.00,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + '24:00:00'::interval),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_metrics_sim (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  followers_count BIGINT NOT NULL DEFAULT 0,
  following_count BIGINT NOT NULL DEFAULT 0,
  posts_count INTEGER NOT NULL DEFAULT 0,
  reach_7d BIGINT NOT NULL DEFAULT 0,
  impressions_7d BIGINT NOT NULL DEFAULT 0,
  profile_visits_7d BIGINT NOT NULL DEFAULT 0,
  saves_7d BIGINT NOT NULL DEFAULT 0,
  shares_7d BIGINT NOT NULL DEFAULT 0,
  comments_7d BIGINT NOT NULL DEFAULT 0,
  likes_7d BIGINT NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'micro'::text,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_synced_at TIMESTAMPTZ,
  last_sync_source text DEFAULT 'simulation'::text,
  raw_followers_value INTEGER,
  followers_source text DEFAULT 'api'::text
);

CREATE TABLE public.influencer_persona_expanded (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  identidade jsonb DEFAULT '{}'::jsonb,
  estilo_de_vida jsonb DEFAULT '{}'::jsonb,
  rotina_semanal jsonb DEFAULT '{}'::jsonb,
  relacoes jsonb DEFAULT '{}'::jsonb,
  contexto_profissional jsonb DEFAULT '{}'::jsonb,
  marcas_e_parcerias jsonb DEFAULT '{}'::jsonb,
  lugares_frequentes jsonb DEFAULT '{}'::jsonb,
  topicos_de_conteudo jsonb DEFAULT '{}'::jsonb,
  regras_de_decisao jsonb DEFAULT '{}'::jsonb,
  raw_interview_text text,
  interview_answers jsonb,
  interview_status text NOT NULL DEFAULT 'pending'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  marcas_representadas jsonb DEFAULT '[]'::jsonb,
  marcas_proibidas jsonb DEFAULT '[]'::jsonb,
  categorias_sensiveis jsonb DEFAULT '[]'::jsonb,
  concorrentes_diretos jsonb DEFAULT '[]'::jsonb,
  collab_permitida BOOLEAN DEFAULT true,
  whitelist_collabs jsonb DEFAULT '[]'::jsonb
);

CREATE TABLE public.influencer_pricing (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  followers_count INTEGER NOT NULL DEFAULT 0,
  avg_reach_percentage numeric DEFAULT 15.00,
  engagement_rate numeric DEFAULT 3.50,
  credibility_score INTEGER DEFAULT 70,
  price_feed_post numeric NOT NULL DEFAULT 50.00,
  price_story numeric NOT NULL DEFAULT 25.00,
  price_feed_stories_pack numeric NOT NULL DEFAULT 65.00,
  price_video_short numeric DEFAULT 150.00,
  price_video_medium numeric DEFAULT 250.00,
  price_video_long numeric DEFAULT 400.00,
  is_custom_pricing BOOLEAN NOT NULL DEFAULT false,
  custom_price_feed_post numeric,
  custom_price_story numeric,
  custom_price_feed_stories_pack numeric,
  custom_price_video_short numeric,
  custom_price_video_medium numeric,
  custom_price_video_long numeric,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_shareboost_links (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  shareboost_account_id uuid NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_simulated_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  follower_count_simulated INTEGER NOT NULL DEFAULT 0,
  avg_reach_simulated INTEGER NOT NULL DEFAULT 0,
  avg_views_simulated INTEGER NOT NULL DEFAULT 0,
  engagement_rate_simulated numeric NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'micro'::text,
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  variation_seed INTEGER NOT NULL DEFAULT (floor((random() * (1000)::double precision)))::integer,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_subscriptions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  brand_client_id uuid,
  plan_id uuid NOT NULL,
  agreed_monthly_price numeric,
  cycle_start date NOT NULL DEFAULT CURRENT_DATE,
  cycle_end date NOT NULL DEFAULT (CURRENT_DATE + '30 days'::interval),
  weekly_posts_limit INTEGER NOT NULL DEFAULT 3,
  weekly_stories_limit INTEGER NOT NULL DEFAULT 5,
  weekly_videos_limit INTEGER NOT NULL DEFAULT 2,
  status text NOT NULL DEFAULT 'active'::text,
  is_manual_payment BOOLEAN DEFAULT true,
  last_payment_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencer_voice_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  voice_provider text NOT NULL DEFAULT 'none'::text,
  voice_id text,
  voice_name text,
  language text DEFAULT 'pt-BR'::text,
  sample_audio_url text,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  status text DEFAULT 'NotConfigured'::text,
  consent_confirmed BOOLEAN DEFAULT false,
  consent_confirmed_by text,
  consent_confirmed_at TIMESTAMPTZ,
  sample_audio_urls jsonb DEFAULT '[]'::jsonb,
  last_test_audio_url text,
  error_message text
);

CREATE TABLE public.influencer_weekly_slots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  week_key text NOT NULL,
  posts_used INTEGER NOT NULL DEFAULT 0,
  posts_limit INTEGER NOT NULL DEFAULT 3,
  stories_used INTEGER NOT NULL DEFAULT 0,
  stories_limit INTEGER NOT NULL DEFAULT 5,
  videos_used INTEGER NOT NULL DEFAULT 0,
  videos_limit INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.influencers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  handle text NOT NULL,
  niche public.niche_type NOT NULL,
  tone text,
  posting_frequency public.posting_frequency_type NOT NULL DEFAULT 'Daily'::posting_frequency_type,
  status public.influencer_status_type NOT NULL DEFAULT 'Active'::influencer_status_type,
  risk_level public.risk_level_type NOT NULL DEFAULT 'Low'::risk_level_type,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  language text,
  country_focus text DEFAULT 'BR'::text,
  content_mix_profile text NOT NULL DEFAULT 'HumanLike'::text,
  preferred_formats TEXT[] DEFAULT ARRAY['StaticPhoto'::text, 'SelfiePhoto'::text, 'ReelVideo'::text, 'Story'::text, 'Carousel'::text],
  profile_photo_url text,
  profile_photo_status text DEFAULT 'None'::text,
  profile_photo_provider text DEFAULT 'None'::text,
  profile_photo_prompt text,
  gender text DEFAULT 'Unknown'::text,
  identity_reference_url text,
  identity_pack_status text DEFAULT 'None'::text,
  identity_descriptor text,
  identity_seed INTEGER,
  identity_negative_prompt text,
  timezone text DEFAULT 'America/Sao_Paulo'::text,
  posting_window_start time DEFAULT '08:30:00'::time without time zone,
  posting_window_end time DEFAULT '21:30:00'::time without time zone,
  archived_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  deleted_reason text,
  identity_images jsonb DEFAULT '[]'::jsonb,
  content_plan jsonb,
  content_plan_source text DEFAULT 'ai_default'::text,
  content_plan_generated_at TIMESTAMPTZ,
  similarity_threshold numeric DEFAULT 0.70,
  anchor_images jsonb DEFAULT '[]'::jsonb,
  owner_type text DEFAULT 'internal'::text,
  subscription_plan text,
  subscription_status text DEFAULT 'none'::text,
  approved_at TIMESTAMPTZ,
  approved_by text,
  user_description text,
  created_by uuid,
  subscription_valid_until TIMESTAMPTZ,
  billing_method text DEFAULT 'wallet'::text,
  last_billing_date TIMESTAMPTZ,
  next_billing_date TIMESTAMPTZ,
  last_video_mode text,
  is_public BOOLEAN NOT NULL DEFAULT true,
  show_in_instagram_cards BOOLEAN NOT NULL DEFAULT true,
  show_in_content_factory BOOLEAN NOT NULL DEFAULT true,
  anchor_face_url text,
  brand_client_id uuid,
  is_available_for_campaigns BOOLEAN DEFAULT false,
  allow_collabs BOOLEAN DEFAULT false,
  auto_publish_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_publish_provider text NOT NULL DEFAULT 'shareboost'::text,
  auto_publish_updated_at TIMESTAMPTZ,
  auto_publish_updated_by text,
  auto_approve_enabled BOOLEAN NOT NULL DEFAULT true,
  influencer_type public.influencer_type NOT NULL DEFAULT 'human'::influencer_type
);

CREATE TABLE public.instagram_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  ig_user_id text NOT NULL,
  ig_username text,
  access_token text NOT NULL,
  token_expires_at TIMESTAMPTZ,
  is_connected BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  page_id text,
  last_error text
);

CREATE TABLE public.instagram_api_capabilities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  capability_key text NOT NULL,
  capability_name text NOT NULL,
  capability_category text NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  requires_approval BOOLEAN DEFAULT true,
  rate_limit_per_hour INTEGER,
  rate_limit_per_day INTEGER,
  required_permissions TEXT[],
  api_endpoint text,
  documentation_url text,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.interaction_history (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  interaction_type text NOT NULL,
  content_item_id uuid,
  external_user_id text,
  external_username text,
  external_user_data jsonb DEFAULT '{}'::jsonb,
  interaction_content text,
  action_taken text,
  action_taken_at TIMESTAMPTZ,
  direction text DEFAULT 'inbound'::text,
  status text DEFAULT 'pending'::text,
  platform text DEFAULT 'instagram'::text,
  raw_data jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.interaction_intents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  intent_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  priority text NOT NULL DEFAULT 'medium'::text,
  trigger_type text,
  trigger_interaction_id uuid,
  trigger_rule_id uuid,
  external_user_id text,
  external_username text,
  external_user_data jsonb DEFAULT '{}'::jsonb,
  original_content text,
  original_content_id text,
  original_platform text DEFAULT 'instagram'::text,
  suggested_text text,
  suggested_media_url text,
  ai_reasoning text,
  ai_model_used text,
  ai_generated_at TIMESTAMPTZ,
  final_text text,
  final_media_url text,
  content_item_id uuid,
  execution_result jsonb DEFAULT '{}'::jsonb,
  platform_response_id text,
  executed_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by text,
  expires_at TIMESTAMPTZ,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.interaction_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  trigger_type text NOT NULL,
  conditions jsonb DEFAULT '{}'::jsonb,
  suggested_action text NOT NULL,
  action_config jsonb DEFAULT '{}'::jsonb,
  priority INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  description text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.owner_earnings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  campaign_id uuid NOT NULL,
  campaign_influencer_id uuid NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'::text,
  credited_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.personas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  bio text,
  voice_style text,
  content_pillars jsonb,
  do_list text,
  dont_list text,
  forbidden_topics text,
  hashtag_rules text,
  cta_style text,
  visual_guidelines text,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  language text DEFAULT 'pt-BR'::text,
  locale_notes text,
  personality text,
  secondary_language text,
  behavioral_limits text,
  interaction_level text DEFAULT 'medium'::text,
  growth_strategy text DEFAULT 'organic'::text,
  persona_core_locked BOOLEAN DEFAULT false,
  persona_core_locked_at TIMESTAMPTZ,
  persona_adjustments jsonb DEFAULT '[]'::jsonb,
  adjustment_count INTEGER DEFAULT 0
);

CREATE TABLE public.platform_connections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  platform text NOT NULL,
  platform_user_id text,
  platform_username text,
  channel_name text,
  access_token text,
  refresh_token text,
  token_expires_at TIMESTAMPTZ,
  is_connected BOOLEAN NOT NULL DEFAULT false,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  last_error text,
  connection_metadata jsonb DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.posting_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  posts_per_day INTEGER NOT NULL DEFAULT 1,
  stories_per_day INTEGER NOT NULL DEFAULT 2,
  reels_per_week INTEGER NOT NULL DEFAULT 3,
  allowed_window_start time NOT NULL DEFAULT '09:00:00'::time without time zone,
  allowed_window_end time NOT NULL DEFAULT '21:00:00'::time without time zone,
  min_hours_between_posts numeric NOT NULL DEFAULT 2.0,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo'::text,
  auto_publish_enabled BOOLEAN NOT NULL DEFAULT false,
  paused BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  backlog_mode_enabled BOOLEAN NOT NULL DEFAULT false,
  backlog_posts_per_day INTEGER NOT NULL DEFAULT 1,
  backlog_stories_per_day INTEGER NOT NULL DEFAULT 1,
  backlog_reels_per_week INTEGER NOT NULL DEFAULT 0,
  backlog_window_start time NOT NULL DEFAULT '09:00:00'::time without time zone,
  backlog_window_end time NOT NULL DEFAULT '21:00:00'::time without time zone,
  backlog_only BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text,
  email text,
  avatar_url text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.publish_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'Queued'::text,
  platform text NOT NULL DEFAULT 'instagram'::text,
  platform_post_id text,
  platform_permalink text,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  target_platform text DEFAULT 'instagram'::text,
  error_code text,
  error_response_summary text,
  last_checked_at TIMESTAMPTZ,
  next_poll_at TIMESTAMPTZ,
  post_fingerprint text,
  lc_post_id text,
  request_id uuid DEFAULT gen_random_uuid(),
  function_name text,
  shareboost_account_id text,
  shareboost_profile_id text,
  http_status INTEGER,
  trace_id text,
  api_message text,
  api_response_summary text,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  state_transition text,
  confirmation_source text
);

CREATE TABLE public.safety_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  max_posts_per_day INTEGER NOT NULL DEFAULT 1,
  max_replies_per_day INTEGER NOT NULL DEFAULT 10,
  reply_delay_min_seconds INTEGER NOT NULL DEFAULT 40,
  reply_delay_max_seconds INTEGER NOT NULL DEFAULT 220,
  cooldown_on_spike BOOLEAN NOT NULL DEFAULT true,
  spike_threshold_percent INTEGER NOT NULL DEFAULT 200,
  pause_reason text,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  platform_language text NOT NULL DEFAULT 'pt-BR'::text,
  default_influencer_language text NOT NULL DEFAULT 'pt-BR'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  auto_approve_all BOOLEAN DEFAULT true,
  auto_generate_content BOOLEAN NOT NULL DEFAULT true,
  auto_generate_visual BOOLEAN NOT NULL DEFAULT true,
  auto_schedule_posts BOOLEAN NOT NULL DEFAULT true,
  visual_provider_default text NOT NULL DEFAULT 'LovableAI'::text,
  max_visual_jobs_per_run INTEGER NOT NULL DEFAULT 10,
  economy_mode BOOLEAN NOT NULL DEFAULT true,
  max_caption_chars_short INTEGER NOT NULL DEFAULT 180,
  max_caption_chars_medium INTEGER NOT NULL DEFAULT 420,
  max_caption_chars_long INTEGER NOT NULL DEFAULT 800,
  story_screen_chars INTEGER NOT NULL DEFAULT 60,
  reel_script_chars INTEGER NOT NULL DEFAULT 320,
  enable_video_generation BOOLEAN NOT NULL DEFAULT false,
  default_visual_mix_profile text NOT NULL DEFAULT 'HumanLike'::text,
  automation_enabled BOOLEAN NOT NULL DEFAULT true,
  content_factory_enabled BOOLEAN NOT NULL DEFAULT true,
  visual_factory_enabled BOOLEAN NOT NULL DEFAULT true,
  scheduler_enabled BOOLEAN NOT NULL DEFAULT true,
  pause_reason text,
  paused_at TIMESTAMPTZ,
  max_instagram_posts_per_hour INTEGER NOT NULL DEFAULT 3,
  auto_execution_enabled BOOLEAN NOT NULL DEFAULT false,
  execution_mode text NOT NULL DEFAULT 'manual'::text,
  n8n_integration_enabled BOOLEAN NOT NULL DEFAULT false,
  n8n_webhook_url text,
  b2c_sandbox_mode BOOLEAN NOT NULL DEFAULT false,
  b2c_credits_balance INTEGER NOT NULL DEFAULT 100,
  b2c_credits_used INTEGER NOT NULL DEFAULT 0,
  sim_metrics_enabled BOOLEAN NOT NULL DEFAULT true,
  sim_metrics_speed text NOT NULL DEFAULT 'demo'::text,
  runway_enabled BOOLEAN DEFAULT true,
  video_generation_enabled BOOLEAN DEFAULT true,
  default_video_duration_seconds INTEGER DEFAULT 5,
  video_daily_cap_per_influencer INTEGER DEFAULT 3,
  elevenlabs_enabled BOOLEAN DEFAULT true,
  video_merge_enabled BOOLEAN DEFAULT true,
  video_execution_mode text DEFAULT 'narration_only'::text,
  talking_head_similarity_min numeric DEFAULT 0.95,
  content_audit_mode BOOLEAN NOT NULL DEFAULT false,
  identity_audit_enabled BOOLEAN DEFAULT false,
  identity_guardrails_enabled BOOLEAN DEFAULT true,
  b2b_brand_clients_enabled BOOLEAN DEFAULT true,
  b2b_payments_enabled BOOLEAN DEFAULT false,
  b2b_marketplace_collabs_enabled BOOLEAN DEFAULT false,
  feature_agency_module BOOLEAN NOT NULL DEFAULT false,
  feature_brand_guide BOOLEAN NOT NULL DEFAULT false,
  feature_creative_bank BOOLEAN NOT NULL DEFAULT false,
  feature_contracts BOOLEAN NOT NULL DEFAULT false,
  feature_briefs BOOLEAN NOT NULL DEFAULT false,
  feature_influencer_life BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE public.shareboost_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL,
  account_id text NOT NULL,
  platform text NOT NULL DEFAULT 'instagram'::text,
  display_name text,
  avatar_url text,
  meta jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  shareboost_profile_id text,
  last_analytics_sync_at TIMESTAMPTZ,
  last_analytics_trace_id text,
  last_analytics_status text,
  last_analytics_error text
);

CREATE TABLE public.shareboost_integrations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  brand_client_id uuid NOT NULL,
  location_id text NOT NULL,
  access_token text NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_plans (
  id text NOT NULL,
  name text NOT NULL,
  price_cents INTEGER NOT NULL,
  posts_per_week INTEGER NOT NULL,
  description text,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  static_posts_per_month INTEGER DEFAULT 12,
  reels_per_month INTEGER DEFAULT 8,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.system_alerts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  alert_type text NOT NULL DEFAULT 'publishing_stuck'::text,
  severity text NOT NULL DEFAULT 'critical'::text,
  title text NOT NULL,
  message text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_at TIMESTAMPTZ,
  resolved_by text,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.system_settings (
  key text NOT NULL,
  value text NOT NULL,
  description text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_wallets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  balance_cents INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.video_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  campaign_id uuid,
  content_id uuid,
  provider text NOT NULL DEFAULT 'runway'::text,
  status text NOT NULL DEFAULT 'Queued'::text,
  runway_task_id text,
  raw_video_url text,
  audio_url text,
  final_video_url text,
  duration_seconds INTEGER DEFAULT 5,
  aspect_ratio text DEFAULT '9:16'::text,
  prompt_text text,
  audio_script_text text,
  error_code text,
  error_message text,
  attempts INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  script_duration_estimated_seconds INTEGER,
  video_mode text DEFAULT 'narration'::text
);

CREATE TABLE public.visual_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL,
  influencer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'Queued'::text,
  attempts INTEGER NOT NULL DEFAULT 0,
  provider text DEFAULT 'LovableAI'::text,
  last_error text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.waiting_list (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  company_name text,
  whatsapp text NOT NULL,
  message text,
  source text DEFAULT 'landing'::text,
  status text DEFAULT 'pending'::text,
  notes text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  website text,
  instagram text
);

CREATE TABLE public.wallet_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  influencer_id uuid,
  amount_cents INTEGER NOT NULL,
  balance_after_cents INTEGER NOT NULL,
  transaction_type text NOT NULL,
  description text NOT NULL,
  reference_id text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 3. PRIMARY KEYS
-- ============================================================
ALTER TABLE public.access_control ADD PRIMARY KEY (id);
ALTER TABLE public.activity_logs ADD PRIMARY KEY (id);
ALTER TABLE public.admin_feature_flags ADD PRIMARY KEY (id);
ALTER TABLE public.admin_user_roles ADD PRIMARY KEY (id);
ALTER TABLE public.analytics_sync_queue ADD PRIMARY KEY (id);
ALTER TABLE public.angelica_daily_outbox ADD PRIMARY KEY (id);
ALTER TABLE public.angelica_system_identity ADD PRIMARY KEY (id);
ALTER TABLE public.auth_sessions ADD PRIMARY KEY (id);
ALTER TABLE public.b2c_credit_transactions ADD PRIMARY KEY (id);
ALTER TABLE public.brand_clients ADD PRIMARY KEY (id);
ALTER TABLE public.brand_credits_ledger ADD PRIMARY KEY (id);
ALTER TABLE public.brand_feature_flags ADD PRIMARY KEY (id);
ALTER TABLE public.brand_guides ADD PRIMARY KEY (id);
ALTER TABLE public.brand_plans ADD PRIMARY KEY (id);
ALTER TABLE public.brand_subscriptions ADD PRIMARY KEY (id);
ALTER TABLE public.brand_users ADD PRIMARY KEY (id);
ALTER TABLE public.brands ADD PRIMARY KEY (id);
ALTER TABLE public.campaign_asset_influencers ADD PRIMARY KEY (id);
ALTER TABLE public.campaign_assets ADD PRIMARY KEY (id);
ALTER TABLE public.campaign_influencers ADD PRIMARY KEY (id);
ALTER TABLE public.campaign_metrics ADD PRIMARY KEY (id);
ALTER TABLE public.campaign_wallet_transactions ADD PRIMARY KEY (id);
ALTER TABLE public.campaigns ADD PRIMARY KEY (id);
ALTER TABLE public.character_episode_memory ADD PRIMARY KEY (id);
ALTER TABLE public.character_generation_jobs ADD PRIMARY KEY (id);
ALTER TABLE public.character_profiles ADD PRIMARY KEY (id);
ALTER TABLE public.character_reference_assets ADD PRIMARY KEY (id);
ALTER TABLE public.character_scene_memory ADD PRIMARY KEY (id);
ALTER TABLE public.client_briefs ADD PRIMARY KEY (id);
ALTER TABLE public.client_contract_templates ADD PRIMARY KEY (id);
ALTER TABLE public.client_contracts ADD PRIMARY KEY (id);
ALTER TABLE public.client_quotes ADD PRIMARY KEY (id);
ALTER TABLE public.content_decision_rules ADD PRIMARY KEY (id);
ALTER TABLE public.content_generation_audits ADD PRIMARY KEY (id);
ALTER TABLE public.content_item_metrics ADD PRIMARY KEY (id);
ALTER TABLE public.content_items ADD PRIMARY KEY (id);
ALTER TABLE public.content_queue ADD PRIMARY KEY (id);
ALTER TABLE public.content_usage_events ADD PRIMARY KEY (id);
ALTER TABLE public.creative_asset_links ADD PRIMARY KEY (id);
ALTER TABLE public.creative_assets ADD PRIMARY KEY (id);
ALTER TABLE public.crm_activities ADD PRIMARY KEY (id);
ALTER TABLE public.crm_leads ADD PRIMARY KEY (id);
ALTER TABLE public.crm_quote_influencers ADD PRIMARY KEY (id);
ALTER TABLE public.crm_quotes ADD PRIMARY KEY (id);
ALTER TABLE public.diagnostics_runs ADD PRIMARY KEY (id);
ALTER TABLE public.follower_memory ADD PRIMARY KEY (id);
ALTER TABLE public.heygen_assets ADD PRIMARY KEY (id);
ALTER TABLE public.heygen_jobs ADD PRIMARY KEY (id);
ALTER TABLE public.heygen_profiles ADD PRIMARY KEY (id);
ALTER TABLE public.heygen_prompts_global ADD PRIMARY KEY (id);
ALTER TABLE public.identity_similarity_audit ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_agent_memory ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_agents ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_assets ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_channels ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_clients ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_content_schedule ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_creative_memory ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_credentials ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_credits_ledger ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_daily_tasks ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_decision_logs ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_life_modes ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_memory_long ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_memory_short ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_metrics_sim ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_persona_expanded ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_pricing ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_shareboost_links ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_simulated_metrics ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_subscriptions ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_voice_profiles ADD PRIMARY KEY (id);
ALTER TABLE public.influencer_weekly_slots ADD PRIMARY KEY (id);
ALTER TABLE public.influencers ADD PRIMARY KEY (id);
ALTER TABLE public.instagram_accounts ADD PRIMARY KEY (id);
ALTER TABLE public.instagram_api_capabilities ADD PRIMARY KEY (id);
ALTER TABLE public.interaction_history ADD PRIMARY KEY (id);
ALTER TABLE public.interaction_intents ADD PRIMARY KEY (id);
ALTER TABLE public.interaction_rules ADD PRIMARY KEY (id);
ALTER TABLE public.owner_earnings ADD PRIMARY KEY (id);
ALTER TABLE public.personas ADD PRIMARY KEY (id);
ALTER TABLE public.platform_connections ADD PRIMARY KEY (id);
ALTER TABLE public.posting_rules ADD PRIMARY KEY (id);
ALTER TABLE public.profiles ADD PRIMARY KEY (id);
ALTER TABLE public.publish_jobs ADD PRIMARY KEY (id);
ALTER TABLE public.safety_rules ADD PRIMARY KEY (id);
ALTER TABLE public.settings ADD PRIMARY KEY (id);
ALTER TABLE public.shareboost_accounts ADD PRIMARY KEY (id);
ALTER TABLE public.shareboost_integrations ADD PRIMARY KEY (id);
ALTER TABLE public.subscription_plans ADD PRIMARY KEY (id);
ALTER TABLE public.system_alerts ADD PRIMARY KEY (id);
ALTER TABLE public.system_settings ADD PRIMARY KEY (key);
ALTER TABLE public.user_roles ADD PRIMARY KEY (id);
ALTER TABLE public.user_wallets ADD PRIMARY KEY (id);
ALTER TABLE public.video_jobs ADD PRIMARY KEY (id);
ALTER TABLE public.visual_jobs ADD PRIMARY KEY (id);
ALTER TABLE public.waiting_list ADD PRIMARY KEY (id);
ALTER TABLE public.wallet_transactions ADD PRIMARY KEY (id);

-- ============================================================
-- 4. UNIQUE CONSTRAINTS
-- ============================================================
ALTER TABLE public.admin_feature_flags ADD CONSTRAINT admin_feature_flags_flag_key_key UNIQUE (flag_key);
ALTER TABLE public.admin_user_roles ADD CONSTRAINT admin_user_roles_user_email_key UNIQUE (user_email);
ALTER TABLE public.angelica_daily_outbox ADD CONSTRAINT angelica_daily_outbox_date_key UNIQUE (date);
ALTER TABLE public.angelica_system_identity ADD CONSTRAINT angelica_system_identity_handle_key UNIQUE (handle);
ALTER TABLE public.auth_sessions ADD CONSTRAINT auth_sessions_session_token_hash_key UNIQUE (session_token_hash);
ALTER TABLE public.brand_clients ADD CONSTRAINT brand_clients_contact_email_key UNIQUE (contact_email);
ALTER TABLE public.influencer_weekly_slots ADD CONSTRAINT influencer_weekly_slots_influencer_id_week_key_key UNIQUE (influencer_id, week_key);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);

-- ============================================================
-- 5. FOREIGN KEYS
-- ============================================================
ALTER TABLE public.activity_logs ADD CONSTRAINT activity_logs_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.analytics_sync_queue ADD CONSTRAINT analytics_sync_queue_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.angelica_system_identity ADD CONSTRAINT angelica_system_identity_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.brand_credits_ledger ADD CONSTRAINT brand_credits_ledger_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.brand_credits_ledger ADD CONSTRAINT brand_credits_ledger_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES public.brand_subscriptions(id);
ALTER TABLE public.brand_feature_flags ADD CONSTRAINT brand_feature_flags_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.brand_guides ADD CONSTRAINT brand_guides_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.brand_subscriptions ADD CONSTRAINT brand_subscriptions_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.brand_subscriptions ADD CONSTRAINT brand_subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.brand_plans(id);
ALTER TABLE public.brand_users ADD CONSTRAINT brand_users_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id);
ALTER TABLE public.campaign_asset_influencers ADD CONSTRAINT campaign_asset_influencers_campaign_asset_id_fkey FOREIGN KEY (campaign_asset_id) REFERENCES public.campaign_assets(id);
ALTER TABLE public.campaign_asset_influencers ADD CONSTRAINT campaign_asset_influencers_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.campaign_assets ADD CONSTRAINT campaign_assets_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.campaign_assets ADD CONSTRAINT campaign_assets_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id);
ALTER TABLE public.campaign_assets ADD CONSTRAINT campaign_assets_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id);
ALTER TABLE public.campaign_assets ADD CONSTRAINT campaign_assets_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.campaign_influencers ADD CONSTRAINT campaign_influencers_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_influencers ADD CONSTRAINT campaign_influencers_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_metrics ADD CONSTRAINT campaign_metrics_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;
ALTER TABLE public.campaign_metrics ADD CONSTRAINT campaign_metrics_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.campaign_wallet_transactions ADD CONSTRAINT campaign_wallet_transactions_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id);
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id);
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_owner_brand_client_id_fkey FOREIGN KEY (owner_brand_client_id) REFERENCES public.brand_clients(id) ON DELETE SET NULL;
ALTER TABLE public.character_episode_memory ADD CONSTRAINT character_episode_memory_character_profile_id_fkey FOREIGN KEY (character_profile_id) REFERENCES public.character_profiles(id);
ALTER TABLE public.character_generation_jobs ADD CONSTRAINT character_generation_jobs_character_profile_id_fkey FOREIGN KEY (character_profile_id) REFERENCES public.character_profiles(id);
ALTER TABLE public.character_profiles ADD CONSTRAINT character_profiles_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.character_reference_assets ADD CONSTRAINT character_reference_assets_character_profile_id_fkey FOREIGN KEY (character_profile_id) REFERENCES public.character_profiles(id);
ALTER TABLE public.character_scene_memory ADD CONSTRAINT character_scene_memory_character_profile_id_fkey FOREIGN KEY (character_profile_id) REFERENCES public.character_profiles(id);
ALTER TABLE public.client_briefs ADD CONSTRAINT client_briefs_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.client_contracts ADD CONSTRAINT client_contracts_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.client_contracts ADD CONSTRAINT client_contracts_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.client_contract_templates(id);
ALTER TABLE public.client_quotes ADD CONSTRAINT client_quotes_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.client_quotes ADD CONSTRAINT client_quotes_brief_id_fkey FOREIGN KEY (brief_id) REFERENCES public.client_briefs(id);
ALTER TABLE public.content_decision_rules ADD CONSTRAINT content_decision_rules_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.content_item_metrics ADD CONSTRAINT content_item_metrics_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id);
ALTER TABLE public.content_items ADD CONSTRAINT content_items_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id);
ALTER TABLE public.content_items ADD CONSTRAINT content_items_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.content_items ADD CONSTRAINT content_items_parent_content_id_fkey FOREIGN KEY (parent_content_id) REFERENCES public.content_items(id);
ALTER TABLE public.content_items ADD CONSTRAINT content_items_target_client_id_fkey FOREIGN KEY (target_client_id) REFERENCES public.brand_clients(id) ON DELETE SET NULL;
ALTER TABLE public.content_queue ADD CONSTRAINT content_queue_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.content_queue ADD CONSTRAINT content_queue_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id);
ALTER TABLE public.content_queue ADD CONSTRAINT content_queue_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.content_queue ADD CONSTRAINT content_queue_publish_job_id_fkey FOREIGN KEY (publish_job_id) REFERENCES public.publish_jobs(id);
ALTER TABLE public.content_usage_events ADD CONSTRAINT content_usage_events_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.content_usage_events ADD CONSTRAINT content_usage_events_content_id_fkey FOREIGN KEY (content_id) REFERENCES public.content_items(id);
ALTER TABLE public.content_usage_events ADD CONSTRAINT content_usage_events_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id);
ALTER TABLE public.content_usage_events ADD CONSTRAINT content_usage_events_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES public.influencer_subscriptions(id);
ALTER TABLE public.follower_memory ADD CONSTRAINT follower_memory_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.influencers ADD CONSTRAINT influencers_brand_client_id_fkey FOREIGN KEY (brand_client_id) REFERENCES public.brand_clients(id);
ALTER TABLE public.influencers ADD CONSTRAINT influencers_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.influencer_credentials ADD CONSTRAINT influencer_credentials_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.instagram_accounts ADD CONSTRAINT instagram_accounts_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.interaction_history ADD CONSTRAINT interaction_history_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id);
ALTER TABLE public.interaction_history ADD CONSTRAINT interaction_history_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.interaction_intents ADD CONSTRAINT interaction_intents_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id);
ALTER TABLE public.interaction_intents ADD CONSTRAINT interaction_intents_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.interaction_intents ADD CONSTRAINT interaction_intents_trigger_interaction_id_fkey FOREIGN KEY (trigger_interaction_id) REFERENCES public.interaction_history(id);
ALTER TABLE public.interaction_intents ADD CONSTRAINT interaction_intents_trigger_rule_id_fkey FOREIGN KEY (trigger_rule_id) REFERENCES public.interaction_rules(id);
ALTER TABLE public.interaction_rules ADD CONSTRAINT interaction_rules_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.personas ADD CONSTRAINT personas_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.publish_jobs ADD CONSTRAINT publish_jobs_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id) ON DELETE CASCADE;
ALTER TABLE public.publish_jobs ADD CONSTRAINT publish_jobs_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.safety_rules ADD CONSTRAINT safety_rules_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;
ALTER TABLE public.visual_jobs ADD CONSTRAINT visual_jobs_content_item_id_fkey FOREIGN KEY (content_item_id) REFERENCES public.content_items(id) ON DELETE CASCADE;
ALTER TABLE public.visual_jobs ADD CONSTRAINT visual_jobs_influencer_id_fkey FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE;

-- ============================================================
-- 6. RLS (all tables have RLS enabled)
-- ============================================================
ALTER TABLE public.access_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angelica_daily_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angelica_system_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b2c_credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_credits_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_asset_influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_episode_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_reference_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_scene_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_contract_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_decision_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_generation_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_item_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creative_asset_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creative_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_quote_influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostics_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follower_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_prompts_global ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.identity_similarity_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_agent_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_content_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_creative_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_credits_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_daily_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_decision_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_life_modes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_memory_long ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_memory_short ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_metrics_sim ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_persona_expanded ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_shareboost_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_simulated_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_voice_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_weekly_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instagram_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instagram_api_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interaction_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interaction_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interaction_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posting_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publish_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shareboost_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shareboost_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visual_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waiting_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 7. VIEWS
-- ============================================================

CREATE OR REPLACE VIEW public.influencer_metrics_current AS
SELECT i.id AS influencer_id, i.name, i.handle, i.niche, i.status, i.profile_photo_url, i.language,
  COALESCE(m.followers_count, 0) AS followers_count,
  COALESCE(m.following_count, 0) AS following_count,
  COALESCE(m.posts_count, 0) AS posts_count,
  COALESCE(m.reach_7d, 0) AS reach_7d,
  COALESCE(m.impressions_7d, 0) AS impressions_7d,
  COALESCE(m.profile_visits_7d, 0) AS profile_visits_7d,
  COALESCE(m.saves_7d, 0) AS saves_7d,
  COALESCE(m.shares_7d, 0) AS shares_7d,
  COALESCE(m.comments_7d, 0) AS comments_7d,
  COALESCE(m.likes_7d, 0) AS likes_7d,
  COALESCE(m.engagement_rate, 0) AS engagement_rate,
  COALESCE(m.tier, 'micro') AS tier,
  m.updated_at AS metrics_updated_at
FROM influencers i
LEFT JOIN influencer_metrics_sim m ON i.id = m.influencer_id
WHERE i.status = 'Active' AND i.deleted_at IS NULL;

CREATE OR REPLACE VIEW public.pending_intents_view AS
SELECT ii.id, ii.influencer_id, i.name AS influencer_name, i.handle AS influencer_handle,
  ii.intent_type, ii.status, ii.priority, ii.trigger_type, ii.external_username,
  ii.original_content, ii.suggested_text, ii.final_text, ii.expires_at,
  ii.created_at, ii.updated_at,
  EXTRACT(epoch FROM (now() - ii.created_at)) / 3600 AS hours_pending,
  CASE WHEN ii.expires_at IS NOT NULL AND ii.expires_at < now() + interval '2 hours' THEN true ELSE false END AS expiring_soon
FROM interaction_intents ii
JOIN influencers i ON i.id = ii.influencer_id
WHERE ii.status IN ('pending', 'approved')
ORDER BY CASE ii.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END, ii.created_at;

CREATE OR REPLACE VIEW public.user_assets_summary AS
SELECT COALESCE(i.user_id, c.user_id) AS user_id,
  COALESCE(i.influencers_count, 0) AS influencers_count,
  COALESCE(c.campaigns_count, 0) AS campaigns_count,
  COALESCE(i.influencers_count, 0) > 0 AS has_influencers,
  COALESCE(c.campaigns_count, 0) > 0 AS has_campaigns,
  c.last_campaign_created_at, i.last_influencer_created_at
FROM (
  SELECT created_by AS user_id, count(*) AS influencers_count, max(created_at) AS last_influencer_created_at
  FROM influencers WHERE created_by IS NOT NULL AND deleted_at IS NULL AND owner_type = 'user_created'
  GROUP BY created_by
) i
FULL JOIN (
  SELECT b2c_user_id AS user_id, count(*) AS campaigns_count, max(created_at) AS last_campaign_created_at
  FROM campaigns WHERE b2c_user_id IS NOT NULL AND campaign_type = 'B2C'
  GROUP BY b2c_user_id
) c ON i.user_id = c.user_id;

-- ============================================================
-- 8. FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.update_brand_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.update_simulated_metrics_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.update_subscription_plans_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin')
$$;

CREATE OR REPLACE FUNCTION public.has_brand_access(_user_id uuid, _brand_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.brand_users WHERE user_id = _user_id AND brand_id = _brand_id)
$$;

CREATE OR REPLACE FUNCTION public.get_user_brand_id(_user_id uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT brand_id FROM public.brand_users WHERE user_id = _user_id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_brand_client(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text = 'brand_client')
$$;

CREATE OR REPLACE FUNCTION public.get_brand_client_id(_user_id uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT id FROM public.brand_clients WHERE user_id = _user_id LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_default_client_id() RETURNS uuid LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
BEGIN RETURN '00000000-0000-0000-0000-000000000001'::UUID; END; $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'), NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.fill_sync_queue_bucket() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  NEW.updated_at = now();
  NEW.run_at_bucket := to_char(NEW.run_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24') || ':' ||
    LPAD(((EXTRACT(MINUTE FROM (NEW.run_at AT TIME ZONE 'UTC'))::int / 30) * 30)::text, 2, '0');
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.auto_enqueue_content() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status = 'Approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'Approved') THEN
    IF EXISTS (SELECT 1 FROM public.influencers WHERE id = NEW.influencer_id AND auto_publish_enabled = true) THEN
      INSERT INTO public.content_queue (content_item_id, influencer_id, platform, status, client_id)
      VALUES (NEW.id, NEW.influencer_id,
        COALESCE((SELECT auto_publish_provider FROM public.influencers WHERE id = NEW.influencer_id), 'shareboost'),
        'ready', COALESCE(NEW.target_client_id, '00000000-0000-0000-0000-000000000001'))
      ON CONFLICT (content_item_id, platform) DO NOTHING;
      UPDATE public.content_items SET publish_pipeline_status = 'queued'
      WHERE id = NEW.id AND publish_pipeline_status IS DISTINCT FROM 'queued';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.get_influencer_credit_balance(_influencer_id uuid, _credit_type text, _cycle_key text DEFAULT NULL) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(SUM(delta), 0)::INTEGER FROM public.influencer_credits_ledger
  WHERE influencer_id = _influencer_id AND credit_type::TEXT = _credit_type AND (_cycle_key IS NULL OR cycle_key = _cycle_key)
$$;

CREATE OR REPLACE FUNCTION public.get_brand_credit_balance(_brand_client_id uuid, _credit_type text, _cycle_key text DEFAULT NULL) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(SUM(delta), 0)::integer FROM public.brand_credits_ledger
  WHERE brand_client_id = _brand_client_id AND credit_type::text = _credit_type AND (_cycle_key IS NULL OR cycle_key = _cycle_key)
$$;

CREATE OR REPLACE FUNCTION public.can_access_campaign(_campaign_id uuid, _user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' SET row_security TO 'off' AS $$
  SELECT public.is_admin(_user_id)
    OR EXISTS (
      SELECT 1 FROM public.campaigns c WHERE c.id = _campaign_id AND (
        c.b2c_user_id = _user_id
        OR (c.brand_id IS NOT NULL AND public.has_brand_access(_user_id, c.brand_id))
        OR EXISTS (SELECT 1 FROM public.campaign_influencers ci JOIN public.influencers i ON i.id = ci.influencer_id WHERE ci.campaign_id = c.id AND i.created_by = _user_id)
      )
    );
$$;

-- ============================================================
-- 9. TRIGGERS
-- ============================================================
CREATE TRIGGER update_access_control_updated_at BEFORE UPDATE ON public.access_control FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_admin_feature_flags_updated_at BEFORE UPDATE ON public.admin_feature_flags FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER sync_queue_before_insert BEFORE INSERT OR UPDATE ON public.analytics_sync_queue FOR EACH ROW EXECUTE FUNCTION fill_sync_queue_bucket();
CREATE TRIGGER update_brand_clients_updated_at BEFORE UPDATE ON public.brand_clients FOR EACH ROW EXECUTE FUNCTION update_brand_updated_at();
CREATE TRIGGER update_brand_feature_flags_updated_at BEFORE UPDATE ON public.brand_feature_flags FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_brand_guides_updated_at BEFORE UPDATE ON public.brand_guides FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_brand_subscriptions_updated_at BEFORE UPDATE ON public.brand_subscriptions FOR EACH ROW EXECUTE FUNCTION update_brand_updated_at();
CREATE TRIGGER update_brands_updated_at BEFORE UPDATE ON public.brands FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_campaign_metrics_updated_at BEFORE UPDATE ON public.campaign_metrics FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_client_contracts_updated_at BEFORE UPDATE ON public.client_contracts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_content_decision_rules_updated_at BEFORE UPDATE ON public.content_decision_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER auto_enqueue_content_trigger AFTER INSERT OR UPDATE ON public.content_items FOR EACH ROW EXECUTE FUNCTION auto_enqueue_content();
CREATE TRIGGER update_crm_leads_updated_at BEFORE UPDATE ON public.crm_leads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_crm_quotes_updated_at BEFORE UPDATE ON public.crm_quotes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_follower_memory_updated_at BEFORE UPDATE ON public.follower_memory FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_heygen_jobs_updated_at BEFORE UPDATE ON public.heygen_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_heygen_profiles_updated_at BEFORE UPDATE ON public.heygen_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_heygen_prompts_global_updated_at BEFORE UPDATE ON public.heygen_prompts_global FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_influencer_agents_updated_at BEFORE UPDATE ON public.influencer_agents FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_influencer_content_schedule_updated_at BEFORE UPDATE ON public.influencer_content_schedule FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_influencer_simulated_metrics_updated_at BEFORE UPDATE ON public.influencer_simulated_metrics FOR EACH ROW EXECUTE FUNCTION update_simulated_metrics_updated_at();
CREATE TRIGGER update_influencer_subscriptions_updated_at BEFORE UPDATE ON public.influencer_subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_visual_jobs_updated_at BEFORE UPDATE ON public.visual_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 10. STORAGE BUCKETS (for reference - create manually)
-- ============================================================
-- visual-assets (public)
-- brand-assets (public)
-- identity-images (public)
-- video-shorts (public)
-- voice-samples (private)
-- voice-outputs (public)
-- voice-audio (public)
-- client-logos (public)
-- brand-guides (public)
-- campaign-assets (public)
-- cinematic-videos (public)
-- character-assets (public)

-- ============================================================
-- END OF SCHEMA DUMP
-- ============================================================
