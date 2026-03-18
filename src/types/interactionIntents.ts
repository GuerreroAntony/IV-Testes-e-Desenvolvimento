// =====================================================
// INTERACTION INTENTS TYPES
// Sistema de intenções de interação para Instagram
// =====================================================

// Tipos de intent
export type IntentType =
  // Respostas
  | 'INTENT_REPLY_DM'
  | 'INTENT_REPLY_COMMENT'
  | 'INTENT_REPLY_STORY_MENTION'
  // Agradecimentos
  | 'INTENT_THANK_FOLLOW'
  | 'INTENT_THANK_ENGAGEMENT'
  | 'INTENT_WELCOME_DM'
  // Publicações
  | 'INTENT_PUBLISH_FEED'
  | 'INTENT_PUBLISH_STORY'
  | 'INTENT_PUBLISH_REEL'
  // Moderação
  | 'INTENT_HIDE_COMMENT'
  | 'INTENT_DELETE_COMMENT'
  // Escalação
  | 'INTENT_ESCALATE_TO_HUMAN';

// Status do intent
export type IntentStatus =
  | 'pending'    // Aguardando aprovação
  | 'approved'   // Aprovado, aguardando execução
  | 'executing'  // Em execução
  | 'executed'   // Executado com sucesso
  | 'failed'     // Falhou na execução
  | 'cancelled'  // Cancelado manualmente
  | 'expired';   // Expirou sem ação

// Prioridade do intent
export type IntentPriority = 'low' | 'medium' | 'high' | 'urgent';

// Interface principal de Interaction Intent
export interface InteractionIntent {
  id: string;
  influencer_id: string;
  
  // Tipo e status
  intent_type: IntentType;
  status: IntentStatus;
  priority: IntentPriority;
  
  // Contexto da interação original
  trigger_type: string | null;
  trigger_interaction_id: string | null;
  trigger_rule_id: string | null;
  
  // Dados do usuário externo
  external_user_id: string | null;
  external_username: string | null;
  external_user_data: Record<string, any>;
  
  // Conteúdo original que disparou
  original_content: string | null;
  original_content_id: string | null;
  original_platform: string;
  
  // Resposta/ação sugerida pela IA
  suggested_text: string | null;
  suggested_media_url: string | null;
  ai_reasoning: string | null;
  ai_model_used: string | null;
  ai_generated_at: string | null;
  
  // Texto final (pode ser editado)
  final_text: string | null;
  final_media_url: string | null;
  
  // Referência ao conteúdo
  content_item_id: string | null;
  
  // Resultado da execução
  execution_result: Record<string, any>;
  platform_response_id: string | null;
  executed_at: string | null;
  
  // Aprovação
  approved_at: string | null;
  approved_by: string | null;
  
  // Expiração
  expires_at: string | null;
  
  // Metadata
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Interface para criar um novo intent
export interface CreateInteractionIntentInput {
  influencer_id: string;
  intent_type: IntentType;
  priority?: IntentPriority;
  trigger_type?: string;
  trigger_interaction_id?: string;
  trigger_rule_id?: string;
  external_user_id?: string;
  external_username?: string;
  external_user_data?: Record<string, any>;
  original_content?: string;
  original_content_id?: string;
  suggested_text?: string;
  content_item_id?: string;
  expires_at?: string;
  notes?: string;
}

// Interface para pending intents view
export interface PendingIntentView {
  id: string;
  influencer_id: string;
  influencer_name: string;
  influencer_handle: string;
  intent_type: IntentType;
  status: IntentStatus;
  priority: IntentPriority;
  trigger_type: string | null;
  external_username: string | null;
  original_content: string | null;
  suggested_text: string | null;
  final_text: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  hours_pending: number;
  expiring_soon: boolean;
}

// Capabilities do Instagram API
export interface InstagramApiCapability {
  id: string;
  capability_key: string;
  capability_name: string;
  capability_category: 'publishing' | 'comments' | 'messaging' | 'insights' | 'moderation';
  is_enabled: boolean;
  requires_approval: boolean;
  rate_limit_per_hour: number | null;
  rate_limit_per_day: number | null;
  required_permissions: string[];
  api_endpoint: string | null;
  documentation_url: string | null;
  notes: string | null;
  created_at: string;
}

// =====================================================
// LABELS PARA UI
// =====================================================

export const INTENT_TYPE_LABELS: Record<IntentType, string> = {
  INTENT_REPLY_DM: 'Responder DM',
  INTENT_REPLY_COMMENT: 'Responder Comentário',
  INTENT_REPLY_STORY_MENTION: 'Responder Menção em Story',
  INTENT_THANK_FOLLOW: 'Agradecer Follow',
  INTENT_THANK_ENGAGEMENT: 'Agradecer Engajamento',
  INTENT_WELCOME_DM: 'Enviar DM de Boas-vindas',
  INTENT_PUBLISH_FEED: 'Publicar no Feed',
  INTENT_PUBLISH_STORY: 'Publicar Story',
  INTENT_PUBLISH_REEL: 'Publicar Reel',
  INTENT_HIDE_COMMENT: 'Ocultar Comentário',
  INTENT_DELETE_COMMENT: 'Deletar Comentário',
  INTENT_ESCALATE_TO_HUMAN: 'Escalar para Humano',
};

export const INTENT_STATUS_LABELS: Record<IntentStatus, string> = {
  pending: 'Pendente',
  approved: 'Aprovado',
  executing: 'Executando',
  executed: 'Executado',
  failed: 'Falhou',
  cancelled: 'Cancelado',
  expired: 'Expirado',
};

export const INTENT_PRIORITY_LABELS: Record<IntentPriority, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
};

export const INTENT_STATUS_COLORS: Record<IntentStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-blue-100 text-blue-800',
  executing: 'bg-purple-100 text-purple-800',
  executed: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
  cancelled: 'bg-gray-100 text-gray-800',
  expired: 'bg-orange-100 text-orange-800',
};

export const INTENT_PRIORITY_COLORS: Record<IntentPriority, string> = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-blue-100 text-blue-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

// Categoria por tipo de intent
export const INTENT_CATEGORY: Record<IntentType, string> = {
  INTENT_REPLY_DM: 'messaging',
  INTENT_REPLY_COMMENT: 'comments',
  INTENT_REPLY_STORY_MENTION: 'comments',
  INTENT_THANK_FOLLOW: 'messaging',
  INTENT_THANK_ENGAGEMENT: 'messaging',
  INTENT_WELCOME_DM: 'messaging',
  INTENT_PUBLISH_FEED: 'publishing',
  INTENT_PUBLISH_STORY: 'publishing',
  INTENT_PUBLISH_REEL: 'publishing',
  INTENT_HIDE_COMMENT: 'moderation',
  INTENT_DELETE_COMMENT: 'moderation',
  INTENT_ESCALATE_TO_HUMAN: 'moderation',
};
