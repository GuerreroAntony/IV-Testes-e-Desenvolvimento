// =====================================================
// INFLUENCER BRAIN TYPES
// Tipos para o cérebro consolidado do Influencer
// =====================================================

// Níveis de interação
export type InteractionLevel = 'low' | 'medium' | 'high';

// Estratégias de crescimento
export type GrowthStrategy = 'organic' | 'relationship' | 'authority';

// Objetivos de conteúdo
export type ContentObjective = 'growth' | 'engagement' | 'relationship' | 'authority' | 'conversion';

// Tipos de trigger de interação
export type InteractionTriggerType =
  | 'post_like'
  | 'story_like'
  | 'story_view'
  | 'new_follow'
  | 'unfollow'
  | 'dm_received'
  | 'comment_received'
  | 'mention'
  | 'story_reply'
  | 'reel_like'
  | 'reel_comment';

// Ações sugeridas
export type SuggestedAction =
  | 'reply_dm'
  | 'thank_like'
  | 'follow_back'
  | 'ignore'
  | 'escalate'
  | 'reply_comment'
  | 'like_back'
  | 'view_profile'
  | 'send_welcome_dm'
  | 'add_to_close_friends';

// Status de interação
export type InteractionStatus = 'pending' | 'processed' | 'ignored' | 'escalated';

// Status de relacionamento com seguidor
export type RelationshipStatus = 'follower' | 'following' | 'mutual' | 'close_friend' | 'blocked' | 'muted';

// =====================================================
// PERSONA ESTENDIDA (campos consolidados)
// =====================================================
export interface PersonaExtended {
  id: string;
  influencer_id: string;
  
  // Campos existentes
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
  
  // Novos campos consolidados
  personality: string | null;
  secondary_language: string | null;
  behavioral_limits: string | null;
  interaction_level: InteractionLevel;
  growth_strategy: GrowthStrategy;
  
  updated_at: string;
}

// =====================================================
// CONTENT DECISION RULES (Content Brain)
// =====================================================
export interface ContentDecisionRules {
  id: string;
  influencer_id: string;
  
  // Quando postar
  preferred_days: string[];
  avoid_days: string[];
  peak_hours_start: string;
  peak_hours_end: string;
  
  // Tipo e frequência
  feed_posts_per_week: number;
  stories_per_day: number;
  reels_per_week: number;
  
  // Objetivos por tipo
  feed_objective: ContentObjective;
  story_objective: ContentObjective;
  reel_objective: ContentObjective;
  
  // Mix de conteúdo (percentuais)
  educational_percent: number;
  personal_percent: number;
  promotional_percent: number;
  entertainment_percent: number;
  
  // Regras especiais
  holiday_posting: boolean;
  weekend_posting: boolean;
  birthday_special_content: boolean;
  
  // Metadata
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================
// INTERACTION RULES
// =====================================================
export interface InteractionConditions {
  follower_count_min?: number;
  follower_count_max?: number;
  is_verified?: boolean;
  is_business?: boolean;
  has_previous_interaction?: boolean;
  engagement_score_min?: number;
  is_mutual_follow?: boolean;
  [key: string]: any;
}

export interface ActionConfig {
  message_template?: string;
  delay_hours?: number;
  delay_minutes?: number;
  max_per_day?: number;
  require_approval?: boolean;
  [key: string]: any;
}

export interface InteractionRule {
  id: string;
  influencer_id: string;
  
  // Trigger da regra
  trigger_type: InteractionTriggerType;
  
  // Condições
  conditions: InteractionConditions;
  
  // Ação sugerida
  suggested_action: SuggestedAction;
  
  // Configurações da ação
  action_config: ActionConfig;
  
  // Prioridade
  priority: number;
  
  // Status
  is_active: boolean;
  
  // Metadata
  description: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================
// INTERACTION HISTORY (Memory)
// =====================================================
export interface ExternalUserData {
  profile_url?: string;
  follower_count?: number;
  is_verified?: boolean;
  bio?: string;
  [key: string]: any;
}

export interface InteractionHistory {
  id: string;
  influencer_id: string;
  
  // Tipo de interação
  interaction_type: InteractionTriggerType | string;
  
  // Referência ao conteúdo
  content_item_id: string | null;
  
  // Dados do usuário externo
  external_user_id: string | null;
  external_username: string | null;
  external_user_data: ExternalUserData;
  
  // Conteúdo da interação
  interaction_content: string | null;
  
  // Ação tomada
  action_taken: SuggestedAction | null;
  action_taken_at: string | null;
  
  // Direção
  direction: 'inbound' | 'outbound';
  
  // Status
  status: InteractionStatus;
  
  // Metadata
  platform: string;
  raw_data: any;
  created_at: string;
}

// =====================================================
// FOLLOWER MEMORY
// =====================================================
export interface FollowerMemory {
  id: string;
  influencer_id: string;
  
  // Dados do seguidor
  external_user_id: string;
  external_username: string | null;
  display_name: string | null;
  profile_url: string | null;
  
  // Métricas
  follower_count: number | null;
  following_count: number | null;
  is_verified: boolean;
  is_business: boolean;
  
  // Relacionamento
  relationship_status: RelationshipStatus;
  
  // Engajamento
  total_interactions: number;
  last_interaction_at: string | null;
  engagement_score: number;
  
  // Tags e notas
  tags: string[];
  notes: string | null;
  
  // Flags
  is_potential_collaborator: boolean;
  is_brand: boolean;
  is_spam: boolean;
  
  // Metadata
  first_seen_at: string;
  updated_at: string;
}

// =====================================================
// HELPER TYPES
// =====================================================

// Labels para UI
export const INTERACTION_LEVEL_LABELS: Record<InteractionLevel, string> = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
};

export const GROWTH_STRATEGY_LABELS: Record<GrowthStrategy, string> = {
  organic: 'Orgânico',
  relationship: 'Relacionamento',
  authority: 'Autoridade',
};

export const CONTENT_OBJECTIVE_LABELS: Record<ContentObjective, string> = {
  growth: 'Crescimento',
  engagement: 'Engajamento',
  relationship: 'Relacionamento',
  authority: 'Autoridade',
  conversion: 'Conversão',
};

export const TRIGGER_TYPE_LABELS: Record<InteractionTriggerType, string> = {
  post_like: 'Curtida em Post',
  story_like: 'Curtida em Story',
  story_view: 'Visualização de Story',
  new_follow: 'Novo Seguidor',
  unfollow: 'Deixou de Seguir',
  dm_received: 'DM Recebida',
  comment_received: 'Comentário Recebido',
  mention: 'Menção',
  story_reply: 'Resposta em Story',
  reel_like: 'Curtida em Reel',
  reel_comment: 'Comentário em Reel',
};

export const SUGGESTED_ACTION_LABELS: Record<SuggestedAction, string> = {
  reply_dm: 'Responder DM',
  thank_like: 'Agradecer Curtida',
  follow_back: 'Seguir de Volta',
  ignore: 'Ignorar',
  escalate: 'Escalar',
  reply_comment: 'Responder Comentário',
  like_back: 'Curtir de Volta',
  view_profile: 'Ver Perfil',
  send_welcome_dm: 'Enviar DM de Boas-vindas',
  add_to_close_friends: 'Adicionar aos Melhores Amigos',
};
