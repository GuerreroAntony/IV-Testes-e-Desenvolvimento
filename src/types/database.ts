export type NicheType = 'Food' | 'Fitness' | 'Parenthood' | 'Fashion' | 'Lifestyle' | 'Beauty' | 'Travel' | 'Tech' | 'Education' | 'Business' | 'Finance' | 'Gaming' | 'Humor' | 'Wellness' | 'Pets' | 'Religion' | 'DIY';
export type PostingFrequencyType = 'Daily' | '5xWeek' | '3xWeek';
export type InfluencerStatusType = 'Active' | 'Paused' | 'Archived';
export type RiskLevelType = 'Low' | 'Medium' | 'High';
export type ContentType = 'FeedPost' | 'Story' | 'ReplySuggestion' | 'VideoShort';
export type ContentStatusType = 'Draft' | 'Approved' | 'Scheduled' | 'Published' | 'Failed';
export type CampaignStatusType = 'Draft' | 'Active' | 'Completed' | 'Paused';
export type EventType = 'PersonaGenerated' | 'ContentGenerated' | 'Scheduled' | 'Published' | 'ReplyPosted' | 'Paused' | 'Error';

export interface Influencer {
  id: string;
  name: string;
  handle: string;
  niche: NicheType;
  tone: string | null;
  posting_frequency: PostingFrequencyType;
  status: InfluencerStatusType;
  risk_level: RiskLevelType;
  notes: string | null;
  language: string | null;
  country_focus: string | null;
  created_at: string;
  profile_photo_url: string | null;
  profile_photo_status: string | null;
  timezone: string | null;
  gender: string | null;
  identity_reference_url: string | null;
  identity_pack_status: string | null;
  identity_descriptor: string | null;
  identity_negative_prompt: string | null;
  identity_seed: number | null;
}

export interface Persona {
  id: string;
  influencer_id: string;
  bio: string | null;
  voice_style: string | null;
  content_pillars: any | null;
  do_list: string | null;
  dont_list: string | null;
  forbidden_topics: string | null;
  hashtag_rules: string | null;
  cta_style: string | null;
  visual_guidelines: string | null;
  language: string | null;
  locale_notes: string | null;
  // Novos campos consolidados do cérebro
  personality: string | null;
  secondary_language: string | null;
  behavioral_limits: string | null;
  interaction_level: 'low' | 'medium' | 'high';
  growth_strategy: 'organic' | 'relationship' | 'authority';
  updated_at: string;
}

export interface Campaign {
  id: string;
  name: string;
  objective: string | null;
  cta: string | null;
  start_date: string | null;
  end_date: string | null;
  status: CampaignStatusType;
  campaign_language_mode: string | null;
  created_at: string;
}

export interface ContentItem {
  id: string;
  influencer_id: string;
  type: ContentType;
  format: string | null;
  format_type: string | null;
  topic: string | null;
  hook_a: string | null;
  hook_b: string | null;
  caption_v1: string | null;
  caption_v2: string | null;
  caption_v3: string | null;
  media_prompt: string | null;
  hashtags: string | null;
  cta: string | null;
  status: ContentStatusType;
  scheduled_window_start: string | null;
  scheduled_window_end: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  campaign_id: string | null;
  created_at: string;
  day_key: string | null;
  timezone: string | null;
  publish_pipeline_status: string | null;
  language: string | null;
  locale_notes: string | null;
  is_backlog: boolean;
  is_watermarked: boolean | null;
  includes_creator_face: boolean | null;
  overlays: string | null;
  parent_content_id: string | null;
  content_source: string | null;
  // Visual Factory fields
  visual_status: 'None' | 'VisualQueued' | 'VisualGenerating' | 'VisualGenerated' | 'VisualFailed';
  visual_asset_url: string | null;
  visual_asset_type: 'Image' | 'Video';
  visual_provider: 'LovableAI' | 'ExternalProvider' | 'None' | 'Manual';
  visual_error: string | null;
  visual_locked: boolean | null;
  visual_seed: number | null;
  needs_approval: boolean;
  approval_status: 'AutoApproved' | 'NeedsReview' | 'Rejected';
  advertiser_approval_status: string | null;
  advertiser_approved_at: string | null;
  // VideoShort specific fields
  video_status: 'Generating' | 'Ready' | 'Failed' | null;
  video_asset_url: string | null;
  video_duration_seconds: number | null;
  video_error: string | null;
  video_mode: string | null;
  video_scenes: any[] | null;
  video_music_style: string | null;
  video_script_text: string | null;
  platform_targets: string[] | null;
  // Voice / audio fields
  voice_audio_url: string | null;
  voice_status: string | null;
  // Source tracking
  source_type: 'generated' | 'imported';
}

export interface SafetyRules {
  id: string;
  influencer_id: string;
  max_posts_per_day: number;
  max_replies_per_day: number;
  reply_delay_min_seconds: number;
  reply_delay_max_seconds: number;
  cooldown_on_spike: boolean;
  spike_threshold_percent: number;
  pause_reason: string | null;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  influencer_id: string | null;
  event_type: EventType;
  message: string | null;
  payload: any | null;
  created_at: string;
}
