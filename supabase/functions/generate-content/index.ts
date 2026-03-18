import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  buildGlobalContentRulesPrompt,
  buildGlobalConstraints,
  THEMATIC_AXES,
  GLOBAL_VISUAL_PROHIBITIONS,
  GLOBAL_TEXT_PROHIBITIONS,
  buildCampaignRulesPrompt,
  type ContentMemoryEntry
} from "../_shared/influencer-content-rules.ts";
import { 
  isAngelicaInfluencer,
  buildAngelicaOverridePrompt,
  ANGELICA_FORBIDDEN_METAPHORS 
} from "../_shared/angelica-content-rules.ts";
import {
  recordAuditEntry,
  extractPersonaSnippet,
  buildVariationDirectivesAudit,
  calculateTextSimilarity,
  type AuditEntry
} from "../_shared/content-audit.ts";
import {
  buildInfluencerContext,
  buildDeepContextPrompt,
  getRelevantAssets,
  validateCommercialConflicts,
  updateAgentMemoryAfterContent,
} from "../_shared/build-influencer-context.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Content formats for rotation
const CONTENT_STYLES = [
  { id: 'educational', name: 'Educativo', desc: 'Dica, tutorial ou passo-a-passo' },
  { id: 'personal', name: 'História Pessoal', desc: 'Rotina, bastidores, experiência real' },
  { id: 'list', name: 'Lista Rápida', desc: 'Checklist, top 5, itens curtos' },
  { id: 'mythbuster', name: 'Mito vs Verdade', desc: 'Desmentir crenças comuns' },
  { id: 'question', name: 'Pergunta', desc: 'Engajar a audiência com uma pergunta' },
];

// Visual formats for HumanLike mix
const VISUAL_FORMATS = ['StaticPhoto', 'SelfiePhoto', 'ReelVideo', 'Story'];

// Weekly format distribution for HumanLike profile
const HUMANLIKE_WEEKLY = [
  'StaticPhoto', 'SelfiePhoto', 'StaticPhoto', 'ReelVideo', 'StaticPhoto', 'SelfiePhoto', 'StaticPhoto'
];

// ========== CREATIVE MEMORY SYSTEM ==========
// Metadata options for creative diversity
const BODY_DIRECTIONS = ['frente', 'esquerda', 'direita', 'tres_quartos'];
const FRAMING_TYPES = ['close', 'meio_corpo', 'ambiente'];
const DOMINANT_EMOTIONS = ['confiante', 'acolhedor', 'inspirador', 'energetico', 'reflexivo', 'divertido', 'sereno'];
const TEXT_STRUCTURES = ['afirmacao', 'pergunta', 'mini_historia', 'convite_direto', 'frase_curta_cta', 'lista', 'reflexao'];

// ========== GLOBAL + ANGELICA CONTENT RULES ==========
// Global rules are applied to ALL influencers
// Angélica-specific rules are applied as overrides on top

// Extended forbidden metaphors including all variations
const ANGELICA_FORBIDDEN_TOPIC_KEYWORDS = [
  'linha reta', 'linhas retas', 'não é linha reta', 'não ser linha reta',
  'curvas', 'curva', 'suas curvas',
  'jornada', 'jornadas', 'sua jornada',
  'caminho', 'caminhos', 'seu caminho',
  'trilha', 'trilhas',
  'estrada', 'estradas',
  'percurso', 'percursos',
  'trajetória', 'trajetórias'
];

// Function to detect forbidden metaphors in recent topics
function detectForbiddenMetaphorsInTopics(recentTopics: string[]): string[] {
  const foundMetaphors: string[] = [];
  const topicsText = recentTopics.join(' ').toLowerCase();
  
  for (const keyword of ANGELICA_FORBIDDEN_TOPIC_KEYWORDS) {
    if (topicsText.includes(keyword.toLowerCase())) {
      foundMetaphors.push(keyword);
    }
  }
  
  return [...new Set(foundMetaphors)]; // Remove duplicates
}

const ANGELICA_TEXT_RULES = `
REGRAS TEXTUAIS ESPECIAIS (ANGÉLICA):
1. PROIBIDO ABSOLUTO - NUNCA usar estas metáforas no topic ou texto: ${ANGELICA_FORBIDDEN_METAPHORS.join(', ')}
2. PROIBIDO ADICIONAL: "linha reta", "curvas", "jornada", "caminho", "trilha", "estrada", "percurso", "trajetória"
3. Explore UM eixo temático diferente a cada conteúdo: ${THEMATIC_AXES.slice(0, 8).join(', ')}
4. O texto deve soar como reflexão VIVA e ESPONTÂNEA
5. Varie tamanho, ritmo e estrutura das frases
6. NUNCA soe como coaching clichê ou frase pronta de IA
`;

const ANGELICA_VISUAL_RULES = `
REGRAS VISUAIS ESPECIAIS (ANGÉLICA):
1. NUNCA repetir consecutivamente: enquadramento, ângulo, cenário, roupa, pose, expressão
2. ALTERNAR entre: close/medium/aberto, interno/externo, neutro/contextual
3. A imagem DEVE parecer um MOMENTO REAL, HUMANO e ESPONTÂNEO
4. NUNCA parecer institucional, catálogo ou corporativa
5. OLHOS naturalmente abertos e relaxados - NUNCA fechados, semicerrados ou arregalados/assustados
`;

interface CreativeMemoryEntry {
  body_direction: string;
  framing_type: string;
  dominant_emotion: string;
  text_structure: string;
}

// Build creative constraints based on recent memory
function buildCreativeConstraints(memory: CreativeMemoryEntry[]): {
  blockedDirections: string[];
  blockedFramings: string[];
  blockedEmotions: string[];
  blockedStructures: string[];
  constraintPrompt: string;
} {
  const blockedDirections: string[] = [];
  const blockedFramings: string[] = [];
  const blockedEmotions: string[] = [];
  const blockedStructures: string[] = [];

  if (memory.length === 0) {
    return { 
      blockedDirections, 
      blockedFramings, 
      blockedEmotions, 
      blockedStructures, 
      constraintPrompt: '' 
    };
  }

  // RULE 1: Block last content's direction, framing, and structure
  const last = memory[0];
  if (last) {
    blockedDirections.push(last.body_direction);
    blockedFramings.push(last.framing_type);
    blockedStructures.push(last.text_structure);
  }

  // RULE 2: If last 2 have same emotion or framing, MUST vary
  if (memory.length >= 2) {
    const secondLast = memory[1];
    if (last.dominant_emotion === secondLast.dominant_emotion) {
      blockedEmotions.push(last.dominant_emotion);
    }
    if (last.framing_type === secondLast.framing_type) {
      blockedFramings.push(last.framing_type);
    }
  }

  // Build constraint prompt
  const constraints: string[] = [];
  
  if (blockedDirections.length > 0) {
    const directionNames: Record<string, string> = {
      'frente': 'de frente para câmera',
      'esquerda': 'olhando para esquerda',
      'direita': 'olhando para direita',
      'tres_quartos': 'em ângulo 3/4'
    };
    constraints.push(`PROIBIDO direção corporal: ${blockedDirections.map(d => directionNames[d] || d).join(', ')}`);
  }
  
  if (blockedFramings.length > 0) {
    const framingNames: Record<string, string> = {
      'close': 'close/rosto',
      'meio_corpo': 'meio corpo',
      'ambiente': 'corpo inteiro/ambiente'
    };
    constraints.push(`PROIBIDO enquadramento: ${blockedFramings.map(f => framingNames[f] || f).join(', ')}`);
  }
  
  if (blockedEmotions.length > 0) {
    constraints.push(`PROIBIDO emoção dominante: ${blockedEmotions.join(', ')}`);
  }
  
  if (blockedStructures.length > 0) {
    const structureNames: Record<string, string> = {
      'afirmacao': 'afirmação direta',
      'pergunta': 'pergunta ao público',
      'mini_historia': 'mini história pessoal',
      'convite_direto': 'convite direto',
      'frase_curta_cta': 'frase curta + CTA',
      'lista': 'lista/enumeração',
      'reflexao': 'reflexão/insight'
    };
    constraints.push(`PROIBIDO estrutura textual: ${blockedStructures.map(s => structureNames[s] || s).join(', ')}`);
  }

  const constraintPrompt = constraints.length > 0 
    ? `\n\nREGRAS DE MEMÓRIA CRIATIVA (OBRIGATÓRIO - baseado nos últimos ${memory.length} conteúdos):\n${constraints.join('\n')}\n\nVARIE pose, ângulo, composição, emoção e estrutura narrativa para evolução criativa natural.\n`
    : '';

  return { blockedDirections, blockedFramings, blockedEmotions, blockedStructures, constraintPrompt };
}

// Extract creative metadata from generated content
function extractCreativeMetadata(
  parsed: any, 
  selectedFormat: string,
  blockedDirections: string[],
  blockedFramings: string[],
  blockedEmotions: string[],
  blockedStructures: string[]
): CreativeMemoryEntry {
  // Determine body direction from media_prompt
  const mediaPrompt = (parsed.media_prompt || '').toLowerCase();
  let body_direction = 'frente';
  if (mediaPrompt.includes('esquerda') || mediaPrompt.includes('left')) body_direction = 'esquerda';
  else if (mediaPrompt.includes('direita') || mediaPrompt.includes('right')) body_direction = 'direita';
  else if (mediaPrompt.includes('3/4') || mediaPrompt.includes('três quartos') || mediaPrompt.includes('three quarter')) body_direction = 'tres_quartos';
  
  // Ensure we don't repeat blocked direction
  if (blockedDirections.includes(body_direction)) {
    const available = BODY_DIRECTIONS.filter(d => !blockedDirections.includes(d));
    body_direction = available[Math.floor(Math.random() * available.length)] || 'frente';
  }

  // Determine framing type
  let framing_type = 'meio_corpo';
  if (selectedFormat === 'SelfiePhoto' || mediaPrompt.includes('close') || mediaPrompt.includes('rosto') || mediaPrompt.includes('face')) {
    framing_type = 'close';
  } else if (mediaPrompt.includes('ambiente') || mediaPrompt.includes('corpo inteiro') || mediaPrompt.includes('full body') || mediaPrompt.includes('wide')) {
    framing_type = 'ambiente';
  }
  
  // Ensure we don't repeat blocked framing
  if (blockedFramings.includes(framing_type)) {
    const available = FRAMING_TYPES.filter(f => !blockedFramings.includes(f));
    framing_type = available[Math.floor(Math.random() * available.length)] || 'meio_corpo';
  }

  // Determine dominant emotion from caption
  const caption = (parsed.caption_v1 || '').toLowerCase();
  let dominant_emotion = 'confiante';
  if (caption.includes('acolh') || caption.includes('abrac') || caption.includes('quer')) dominant_emotion = 'acolhedor';
  else if (caption.includes('inspir') || caption.includes('sonho') || caption.includes('possível')) dominant_emotion = 'inspirador';
  else if (caption.includes('energia') || caption.includes('vamos') || caption.includes('bora')) dominant_emotion = 'energetico';
  else if (caption.includes('reflect') || caption.includes('pens') || caption.includes('momento')) dominant_emotion = 'reflexivo';
  else if (caption.includes('divert') || caption.includes('rir') || caption.includes('kk') || caption.includes('haha')) dominant_emotion = 'divertido';
  else if (caption.includes('paz') || caption.includes('calm') || caption.includes('tranquil')) dominant_emotion = 'sereno';
  
  // Ensure we don't repeat blocked emotion
  if (blockedEmotions.includes(dominant_emotion)) {
    const available = DOMINANT_EMOTIONS.filter(e => !blockedEmotions.includes(e));
    dominant_emotion = available[Math.floor(Math.random() * available.length)] || 'confiante';
  }

  // Determine text structure
  let text_structure = 'afirmacao';
  if (caption.includes('?')) text_structure = 'pergunta';
  else if (caption.includes('era uma vez') || caption.includes('lembro') || caption.includes('outro dia') || caption.includes('quando eu')) text_structure = 'mini_historia';
  else if (caption.includes('vem') || caption.includes('clique') || caption.includes('acesse') || caption.includes('confira')) text_structure = 'convite_direto';
  else if (caption.length < 150 && (caption.includes('👇') || caption.includes('link') || caption.includes('bio'))) text_structure = 'frase_curta_cta';
  else if (caption.includes('1.') || caption.includes('1)') || caption.includes('primeiro') || caption.includes('segundo')) text_structure = 'lista';
  else if (caption.includes('perceb') || caption.includes('entend') || caption.includes('aprend')) text_structure = 'reflexao';
  
  // Ensure we don't repeat blocked structure
  if (blockedStructures.includes(text_structure)) {
    const available = TEXT_STRUCTURES.filter(s => !blockedStructures.includes(s));
    text_structure = available[Math.floor(Math.random() * available.length)] || 'afirmacao';
  }

  return { body_direction, framing_type, dominant_emotion, text_structure };
}

function getFormatForDay(dayOfWeek: number, influencerIndex: number, preferredFormats: string[]): string {
  // Rotate based on day and influencer index to create variation
  const baseIndex = (dayOfWeek + influencerIndex) % HUMANLIKE_WEEKLY.length;
  const format = HUMANLIKE_WEEKLY[baseIndex];
  
  // If format not in preferred, find alternative
  if (!preferredFormats.includes(format)) {
    return preferredFormats[0] || 'StaticPhoto';
  }
  return format;
}

function getMediaPromptForFormat(format: string, topic: string, visualGuidelines: string): string {
  // ANTI-UI: Replace "Instagram-ready" with clean photo terminology
  const base = visualGuidelines 
    ? visualGuidelines.replace(/Instagram[- ]?ready/gi, 'professional quality').replace(/Instagram/gi, 'professional')
    : "Modern, clean, professional quality";
  
  switch (format) {
    case 'SelfiePhoto':
      return `Selfie style photo about ${topic}. Natural phone camera look, casual creator vibe, authentic and relatable. ${base}`;
    case 'ReelVideo':
      return `Short vertical video concept for ${topic}. 9:16 aspect ratio, handheld feel, human creator aesthetic, dynamic and engaging. ${base}`;
    case 'Carousel':
      return `Visual scene for ${topic}. PURE IMAGERY ONLY - NO TEXT, NO WORDS, NO NUMBERS, NO SLIDE LABELS. Show people, objects, environment with cohesive color palette. ${base}`;
    case 'Story':
      // SINGLE SCREEN ONLY - Version 2 format - NO Instagram terminology
      return `Single vertical scene for ${topic}. 9:16 vertical format, one cohesive scene, visually impactful, minimal text space. Clean photorealistic photo. ${base}`;
    default: // StaticPhoto
      return `Clean lifestyle photo about ${topic}. Professional quality, aesthetically pleasing, great composition. ${base}`;
  }
}

function truncateText(text: string, maxChars: number): { text: string; truncated: boolean } {
  if (!text || text.length <= maxChars) {
    return { text, truncated: false };
  }
  return { text: text.substring(0, maxChars - 3) + "...", truncated: true };
}

// SINGLE SCREEN VALIDATION: Detect multi-screen content patterns
const MULTI_SCREEN_PATTERNS = [
  /\b(Tela|TELA|Screen|SCREEN)\s*\d+/gi,
  /\b(Slide|SLIDE)\s*\d+/gi,
  /\b(Frame|FRAME)\s*\d+/gi,
  /\b(Parte|PARTE|Part|PART)\s*\d+/gi,
  /\bArraste\b/gi,
  /\bSwipe\b/gi,
  /\bpr[óo]xima\s+tela/gi,
  /\bnext\s+screen/gi,
  /\bveja\s+na\s+pr[óo]xima/gi,
  /\bsee\s+next/gi,
  /\bcontinua\s+no\s+(pr[óo]ximo|segundo)/gi,
  /\bcontinued\s+in\s+(next|second)/gi,
];

function detectMultiScreenContent(text: string): boolean {
  if (!text) return false;
  return MULTI_SCREEN_PATTERNS.some(pattern => pattern.test(text));
}

// STORY SINGLE SCREEN: Sanitization function to remove multi-screen references
function sanitizeStoryText(text: string): { text: string; sanitized: boolean; hasMultiScreen: boolean } {
  if (!text) return { text: '', sanitized: false, hasMultiScreen: false };
  
  const originalText = text;
  const hasMultiScreen = detectMultiScreenContent(text);
  let sanitized = text;
  
  // Remove "Tela X:", "TELA X:", "Slide X:", "Frame X:", "Parte X:", "Screen X:"
  sanitized = sanitized.replace(/\b(Tela|TELA|Slide|SLIDE|Frame|FRAME|Parte|PARTE|Screen|SCREEN)\s*\d+\s*[:\-]?\s*/gi, '');
  
  // Remove standalone numbered prefixes like "1:", "2:", "3:"
  sanitized = sanitized.replace(/^\s*\d+\s*[:\-]\s*/gm, '');
  
  // Remove multi-screen references
  sanitized = sanitized.replace(/\bArraste\b/gi, '');
  sanitized = sanitized.replace(/\bSwipe\b/gi, '');
  sanitized = sanitized.replace(/\bpr[óo]xima\s+tela\b/gi, '');
  sanitized = sanitized.replace(/\bnext\s+screen\b/gi, '');
  sanitized = sanitized.replace(/\bveja\s+na\s+pr[óo]xima\b/gi, '');
  sanitized = sanitized.replace(/\bsee\s+next\b/gi, '');
  
  // Remove newlines and condense to single paragraph
  sanitized = sanitized.replace(/\n+/g, ' ').trim();
  
  // Remove multiple spaces
  sanitized = sanitized.replace(/\s+/g, ' ').trim();
  
  // Truncate to 120 chars if too long
  if (sanitized.length > 120) {
    sanitized = sanitized.substring(0, 117) + '...';
  }
  
  const wasSanitized = sanitized !== originalText;
  
  return { text: sanitized, sanitized: wasSanitized, hasMultiScreen };
}

// IDENTITY CONSISTENCY: Determine if content should include creator face
function shouldIncludeCreatorFace(format: string, niche: string, topic: string): boolean {
  // SelfiePhoto always includes creator face
  if (format === 'SelfiePhoto') return true;
  
  // ReelVideo typically features the creator
  if (format === 'ReelVideo') return true;
  
  // Stories often feature the creator
  if (format === 'Story') return true;
  
  // For StaticPhoto and Carousel, analyze topic/niche
  // Keywords that suggest NO person needed
  const noPersonKeywords = [
    'receita', 'recipe', 'comida', 'food', 'prato', 'dish',
    'paisagem', 'landscape', 'natureza', 'nature',
    'objeto', 'object', 'produto', 'product',
    'detalhe', 'detail', 'textura', 'texture',
    'ambiente', 'ambiente', 'room', 'space',
    'dica', 'tip', 'lista', 'list', 'checklist'
  ];
  
  const topicLower = (topic || '').toLowerCase();
  const hasNoPersonKeyword = noPersonKeywords.some(kw => topicLower.includes(kw));
  
  // Default: include creator for personal/lifestyle content
  return !hasNoPersonKeyword;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      influencerId, name, niche, tone, contentType, 
      language: inputLanguage, format: inputFormat, skipAutomationCheck,
      preserveVisual, existingContentId, skipSubscriptionCheck
    } = await req.json();

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // ========== NEW SUBSCRIPTION + CADENCE CHECK ==========
    // Check influencer_subscriptions table for active plan, credits, and weekly slots
    if (!skipSubscriptionCheck) {
      // First check new influencer_subscriptions system
      const { data: influencerSubscription } = await supabase
        .from('influencer_subscriptions')
        .select(`
          id, status, cycle_start, cycle_end,
          weekly_posts_limit, weekly_stories_limit, weekly_videos_limit,
          brand_plans (id, code, name)
        `)
        .eq('influencer_id', influencerId)
        .maybeSingle();

      // If influencer has a subscription in new system, use cadence-based validation
      if (influencerSubscription) {
        const today = new Date().toISOString().split('T')[0];

        // Check subscription status
        if (influencerSubscription.status !== 'active') {
          console.log(`[GenerateContent] Subscription not active for ${influencerId} - status: ${influencerSubscription.status}`);
          
          await supabase.from('activity_logs').insert({
            influencer_id: influencerId,
            event_type: 'AutomationBlocked',
            message: `Content generation blocked - subscription ${influencerSubscription.status}`,
            payload: { process_name: 'GenerateContent', reason: 'SUBSCRIPTION_NOT_ACTIVE', contentType }
          });

          return new Response(JSON.stringify({ 
            error: 'Subscription not active',
            code: 'SUBSCRIPTION_NOT_ACTIVE',
            blocked: true,
            status: influencerSubscription.status
          }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check cycle expiration
        if (influencerSubscription.cycle_end < today) {
          console.log(`[GenerateContent] Subscription cycle expired for ${influencerId}`);
          
          await supabase.from('activity_logs').insert({
            influencer_id: influencerId,
            event_type: 'AutomationBlocked',
            message: 'Content generation blocked - cycle expired',
            payload: { process_name: 'GenerateContent', reason: 'CYCLE_EXPIRED', cycle_end: influencerSubscription.cycle_end, contentType }
          });

          return new Response(JSON.stringify({ 
            error: 'Subscription cycle expired',
            code: 'CYCLE_EXPIRED',
            blocked: true,
            cycle_end: influencerSubscription.cycle_end
          }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Map content type to credit type
        const creditTypeMap: Record<string, string> = {
          'FeedPost': 'static_post',
          'Story': 'story',
          'VideoShort': 'video'
        };
        const creditType = creditTypeMap[contentType] || 'static_post';
        const cycleKey = influencerSubscription.cycle_start.substring(0, 7);

        // Check credit balance
        const { data: creditBalance } = await supabase
          .rpc('get_influencer_credit_balance', {
            _influencer_id: influencerId,
            _credit_type: creditType,
            _cycle_key: cycleKey
          });

        if ((creditBalance || 0) <= 0) {
          console.log(`[GenerateContent] No credits available for ${influencerId} - type: ${creditType}`);
          
          await supabase.from('activity_logs').insert({
            influencer_id: influencerId,
            event_type: 'AutomationBlocked',
            message: `Content generation blocked - no ${creditType} credits`,
            payload: { process_name: 'GenerateContent', reason: 'NO_CREDITS', credit_type: creditType, balance: creditBalance, contentType }
          });

          return new Response(JSON.stringify({ 
            error: `No credits available for ${contentType}`,
            code: 'NO_CREDITS',
            blocked: true,
            credit_type: creditType,
            balance: creditBalance || 0
          }), {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check weekly slot availability
        const { data: slotAvailable } = await supabase
          .rpc('check_weekly_slot_available', {
            _influencer_id: influencerId,
            _content_type: contentType
          });

        if (!slotAvailable) {
          console.log(`[GenerateContent] Weekly slot limit reached for ${influencerId} - type: ${contentType}`);
          
          await supabase.from('activity_logs').insert({
            influencer_id: influencerId,
            event_type: 'AutomationBlocked',
            message: `Content generation blocked - weekly ${contentType} limit reached`,
            payload: { process_name: 'GenerateContent', reason: 'WEEKLY_LIMIT_REACHED', contentType }
          });

          return new Response(JSON.stringify({ 
            error: `Weekly limit reached for ${contentType}`,
            code: 'WEEKLY_LIMIT_REACHED',
            blocked: true,
            content_type: contentType
          }), {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        console.log(`[GenerateContent] Cadence check passed for ${influencerId} - credits: ${creditBalance}, slot available`);
      } else {
        // Fallback to legacy subscription check on influencers table
        const { data: influencerSub, error: subError } = await supabase
          .from('influencers')
          .select('id, subscription_status, subscription_valid_until, owner_type, created_by')
          .eq('id', influencerId)
          .single();

        if (!subError && influencerSub) {
          // Only user-created influencers need subscription validation
          if (influencerSub.created_by && influencerSub.owner_type !== 'platform') {
            const now = new Date();
            const validUntil = influencerSub.subscription_valid_until 
              ? new Date(influencerSub.subscription_valid_until) 
              : null;

            const isActive = 
              influencerSub.subscription_status === 'active' && 
              validUntil && 
              validUntil > now;

            if (!isActive) {
              // Mark as overdue if expired
              if (influencerSub.subscription_status === 'active' && validUntil && validUntil <= now) {
                await supabase
                  .from('influencers')
                  .update({ subscription_status: 'overdue' })
                  .eq('id', influencerId);
              }

              console.log(`[GenerateContent] Legacy subscription not active for ${influencerId} - blocking generation`);
              
              await supabase.from('activity_logs').insert({
                influencer_id: influencerId,
                event_type: 'AutomationBlocked',
                message: 'Content generation blocked - subscription not active',
                payload: { 
                  process_name: 'GenerateContent',
                  reason: 'Subscription not active (legacy)',
                  subscription_status: influencerSub.subscription_status,
                  valid_until: influencerSub.subscription_valid_until,
                  contentType
                }
              });

              return new Response(JSON.stringify({ 
                error: 'Subscription not active',
                code: 'SUBSCRIPTION_INACTIVE',
                blocked: true,
                subscription_status: influencerSub.subscription_status
              }), {
                status: 402,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              });
            }
          }
        }
      }
    }
    // ========== END SUBSCRIPTION + CADENCE CHECK ==========
    
    // Get settings for economy mode, limits, and automation state
    const { data: settings } = await supabase
      .from("settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    // Check automation settings (skip if manual override provided)
    if (!skipAutomationCheck && settings && (!settings.automation_enabled || !settings.content_factory_enabled)) {
      console.log('[GenerateContent] Automation paused - aborting');
      
      // Log the block
      await supabase.from('activity_logs').insert({
        influencer_id: influencerId,
        event_type: 'AutomationBlocked',
        message: 'Content generation blocked - automation paused',
        payload: { 
          process_name: 'GenerateContent',
          reason: !settings.automation_enabled ? 'Global automation disabled' : 'Content factory disabled',
          contentType
        }
      });

      return new Response(JSON.stringify({ 
        error: 'Automation paused',
        code: 'AUTOMATION_PAUSED',
        blocked: true 
      }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // Calculate today's date in America/Sao_Paulo timezone
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const today = formatter.format(now);
    const dayOfWeek = now.getDay();

    console.log(`Generating ${contentType} for ${name} (${niche})...`);

    const economyMode = settings?.economy_mode !== false;
    const maxCaptionShort = settings?.max_caption_chars_short || 180;
    const maxCaptionMedium = settings?.max_caption_chars_medium || 420;
    const maxCaptionLong = settings?.max_caption_chars_long || 800;
    const storyScreenChars = settings?.story_screen_chars || 60;
    const reelScriptChars = settings?.reel_script_chars || 320;
    
    // ABSOLUTE MAX LIMIT - texts must be COMPLETE within this limit
    const ABSOLUTE_MAX_CAPTION = 2000;

    // Get influencer with preferred formats
    const { data: influencer } = await supabase
      .from("influencers")
      .select("preferred_formats, content_mix_profile")
      .eq("id", influencerId)
      .single();

    const preferredFormats = influencer?.preferred_formats || VISUAL_FORMATS;
    const influencerIndex = influencerId.charCodeAt(0) % 10;

    // Get persona (graceful fallback if missing)
    const { data: personaData, error: personaError } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    const persona = (personaData && personaData.bio) ? personaData : {
      bio: `${name || 'Influenciador'} é um criador de conteúdo no nicho de ${niche || 'Lifestyle'}.`,
      personality: 'Autêntico e engajador',
      voice_style: 'Natural e acessível',
      visual_guidelines: `Estilo visual ${niche || 'lifestyle'}, composição limpa e atrativa.`,
      content_pillars: null,
      do_list: null,
      dont_list: null,
      forbidden_topics: 'Evitar política, promessas irreais, conteúdo sensível',
      language: inputLanguage || 'pt-BR',
      instagram_handle: handle || '',
      ...(personaData || {}),
      bio: (personaData?.bio) || `${name || 'Influenciador'} é um criador de conteúdo no nicho de ${niche || 'Lifestyle'}.`,
    };

    if (!personaData?.bio) {
      console.log(`[generate-content] No persona found for ${influencerId}, using fallback`);
    }

    // Get content decision rules for this influencer
    const { data: contentRules } = await supabase
      .from("content_decision_rules")
      .select("feed_objective, story_objective, reel_objective")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    const feedObjective = contentRules?.feed_objective || null;
    const storyObjective = contentRules?.story_objective || null;
    const reelObjective = contentRules?.reel_objective || null;

    // ========== DEEP PERSONA CONTEXT (ADDITIVE) ==========
    const deepContext = await buildInfluencerContext(supabase, influencerId);
    const deepContextPrompt = deepContext.hasData ? buildDeepContextPrompt(deepContext, persona.language || inputLanguage || "pt-BR") : "";
    if (deepContext.hasData) {
      console.log(`[DeepPersona] Loaded for ${influencerId}: assets=${Object.values(deepContext.assets_disponiveis).flat().length}, memory=${Object.keys(deepContext.memoria_recente).length > 0 ? 'yes' : 'no'}`);
    }
    // ========== END DEEP PERSONA CONTEXT ==========

    // Resolve language
    let resolvedLanguage = persona.language || inputLanguage || settings?.default_influencer_language || "pt-BR";
    const isPortuguese = resolvedLanguage === "pt-BR";

    // Determine format for this content
    let selectedFormat = inputFormat || (contentType === "Story" ? "Story" : getFormatForDay(dayOfWeek, influencerIndex, preferredFormats));

    // Get caption target based on format
    // If feedObjective mentions "mínimo X caracteres", use that as the target
    let captionTargetChars = maxCaptionMedium;
    let scriptTargetChars: number | null = null;
    
    // Check if feedObjective specifies a custom character limit
    const customLimitMatch = feedObjective?.match(/mínimo\s*(\d+)\s*caracteres/i);
    const customLimit = customLimitMatch ? parseInt(customLimitMatch[1], 10) : null;
    
    switch (selectedFormat) {
      case 'SelfiePhoto':
      case 'Carousel':
        captionTargetChars = customLimit || maxCaptionShort;
        break;
      case 'ReelVideo':
        captionTargetChars = customLimit || maxCaptionShort;
        scriptTargetChars = reelScriptChars;
        break;
      case 'Story':
        // SINGLE SCREEN: max 120 chars for version 2
        captionTargetChars = 120;
        break;
      default:
        // Use custom limit if specified, otherwise use maxCaptionLong for more elaborated content
        captionTargetChars = customLimit || maxCaptionLong;
    }

    // Get last 30 content items for memory
    const { data: recentContent } = await supabase
      .from("content_items")
      .select("topic, hook_a, hook_b, cta, hashtags, format_type, format, day_key")
      .eq("influencer_id", influencerId)
      .order("created_at", { ascending: false })
      .limit(30);

    // ========== CREATIVE MEMORY SYSTEM ==========
    // Fetch last 5 creative memory entries for this influencer (expanded from 3 for better anti-repetition)
    const { data: creativeMemory } = await supabase
      .from("influencer_creative_memory")
      .select("body_direction, framing_type, dominant_emotion, text_structure")
      .eq("influencer_id", influencerId)
      .order("created_at", { ascending: false })
      .limit(5);

    // Build creative constraints based on memory
    const creativeConstraints = buildCreativeConstraints(creativeMemory || []);
    console.log(`[CreativeMemory] Influencer ${influencerId}: ${creativeMemory?.length || 0} memory entries, constraints: ${creativeConstraints.constraintPrompt ? 'applied' : 'none'}`);
    // ========== END CREATIVE MEMORY SYSTEM ==========

    // Determine content style rotation
    const recentStyles = (recentContent || [])
      .filter(c => c.format_type)
      .slice(0, 5)
      .map(c => c.format_type);
    
    const availableStyles = CONTENT_STYLES.filter(f => !recentStyles.includes(f.id));
    const selectedStyle = availableStyles.length > 0 
      ? availableStyles[Math.floor(Math.random() * availableStyles.length)]
      : CONTENT_STYLES[Math.floor(Math.random() * CONTENT_STYLES.length)];

    // Build memory context - expanded window for better anti-repetition
    const recentTopics = (recentContent || []).map(c => c.topic).filter(Boolean).slice(0, 20);
    const recentHooks = (recentContent || []).flatMap(c => [c.hook_a, c.hook_b]).filter(Boolean).slice(0, 10);
    const lastCTA = recentContent?.[0]?.cta || "";
    
    // ========== ANGÉLICA METAPHOR DETECTION ==========
    // Detect forbidden metaphors in recent topics for Angélica
    const detectedForbiddenMetaphors = detectForbiddenMetaphorsInTopics(recentTopics);
    const hasForbiddenMetaphors = detectedForbiddenMetaphors.length > 0;

    // Parse content pillars
    let pillarsText = "";
    if (persona.content_pillars && Array.isArray(persona.content_pillars)) {
      pillarsText = persona.content_pillars.map((p: any) => `- ${p.name}: ${p.description}`).join("\n");
    }

    // Parse do_list and dont_list
    let doListText = "";
    if (persona.do_list) {
      if (Array.isArray(persona.do_list)) {
        doListText = persona.do_list.join("\n- ");
      } else if (typeof persona.do_list === 'string') {
        doListText = persona.do_list;
      }
    }

    let dontListText = "";
    if (persona.dont_list) {
      if (Array.isArray(persona.dont_list)) {
        dontListText = persona.dont_list.join("\n- ");
      } else if (typeof persona.dont_list === 'string') {
        dontListText = persona.dont_list;
      }
    }

    // Build content objective section
    const objectiveSection = feedObjective 
      ? `\nOBJETIVO DE CONTEÚDO:\n${feedObjective}\n`
      : '';

    // ========== GLOBAL CONTENT RULES (ALL INFLUENCERS) ==========
    const globalContentRules = buildGlobalContentRulesPrompt();
    
    // Check if this is Angélica for enhanced rules
    const isAngelica = isAngelicaInfluencer(name || '', persona.instagram_handle || '');
    
    // Log detection for debugging
    if (isAngelica && hasForbiddenMetaphors) {
      console.log(`[AngelicaGuard] Detected forbidden metaphors in recent topics: ${detectedForbiddenMetaphors.join(', ')}`);
    }
    
    // Build Angélica's override prompt if applicable
    const angelicaOverridePrompt = isAngelica ? buildAngelicaOverridePrompt() : '';
    
    // Build reinforced metaphor warning if forbidden metaphors detected
    const metaphorWarning = (isAngelica && hasForbiddenMetaphors) 
      ? `\n⚠️ ALERTA DE REPETIÇÃO DETECTADO ⚠️
METÁFORAS JÁ USADAS RECENTEMENTE (ESTRITAMENTE PROIBIDAS):
${detectedForbiddenMetaphors.map(m => `- "${m}"`).join('\n')}

Você DEVE escolher um tema COMPLETAMENTE DIFERENTE.
Sugiro explorar: ${THEMATIC_AXES.filter(a => !recentTopics.join(' ').toLowerCase().includes(a.toLowerCase())).slice(0, 5).join(', ')}
`
      : '';
    
    // Combine: Global rules + Angélica overrides (if applicable)
    const angelicaEnhancedRules = isAngelica 
      ? `\n═══════════════════════════════════════
REGRAS ESPECIAIS ANGÉLICA (OBRIGATÓRIAS):
${ANGELICA_TEXT_RULES}
${ANGELICA_VISUAL_RULES}
${metaphorWarning}
═══════════════════════════════════════\n`
      : '';

    // Build system prompt with GLOBAL rules for ALL influencers
    const systemPrompt = isPortuguese 
      ? `Você é um criador de conteúdo brasileiro especializado em Instagram para o nicho ${niche}.
Você cria conteúdo autêntico, humano e engajador. NUNCA mencione IA, automação ou sistemas.

${globalContentRules}
${angelicaOverridePrompt}

PERSONA DO INFLUENCIADOR:
Bio: ${persona.bio}
Personalidade: ${persona.personality || 'Autêntico e engajador'}
Voz: ${persona.voice_style || 'Autêntico e engajador'}
Pilares: ${pillarsText || 'Variado dentro do nicho'}
${objectiveSection}
O QUE FAZER (OBRIGATÓRIO):
${doListText || 'Criar conteúdo autêntico e engajador'}

O QUE NÃO FAZER:
${dontListText || 'Evitar conteúdo genérico'}

TÓPICOS PROIBIDOS:
${persona.forbidden_topics || 'Evitar política, promessas irreais, conteúdo sensível'}

DIRETRIZES VISUAIS DA PERSONA (OBRIGATÓRIO no media_prompt):
${persona.visual_guidelines || 'Seguir estilo do nicho'}
${angelicaEnhancedRules}
${deepContextPrompt}
MODO ECONOMIA: ${economyMode ? 'ATIVO - Seja conciso, gere menos texto' : 'DESATIVADO - Pode elaborar mais'}
${creativeConstraints.constraintPrompt}
Responda APENAS em JSON válido, sem markdown.`
      : `You are an American content creator specialized in Instagram for the ${niche} niche.
You create authentic, human, and engaging content. NEVER mention AI, automation, or systems.

${globalContentRules}
${angelicaOverridePrompt}

INFLUENCER PERSONA:
Bio: ${persona.bio}
Personality: ${persona.personality || 'Authentic and engaging'}
Voice: ${persona.voice_style || 'Authentic and engaging'}
Pillars: ${pillarsText || 'Varied within the niche'}
${objectiveSection}
WHAT TO DO (MANDATORY):
${doListText || 'Create authentic and engaging content'}

WHAT NOT TO DO:
${dontListText || 'Avoid generic content'}

FORBIDDEN TOPICS:
${persona.forbidden_topics || 'Avoid politics, unrealistic promises, sensitive content'}

VISUAL GUIDELINES FOR PERSONA (MANDATORY in media_prompt):
${persona.visual_guidelines || 'Follow niche style'}
${deepContextPrompt}
ECONOMY MODE: ${economyMode ? 'ACTIVE - Be concise, generate less text' : 'DISABLED - Can elaborate more'}
${creativeConstraints.constraintPrompt}
Respond ONLY in valid JSON, no markdown.`;

    // 65% SOCIAL INTERACTION RULE for André Abootre & Jimmy Peixoto
    // When visual_guidelines mention "INTERAÇÃO COM PESSOAS", enforce people in 65% of content
    const guidelinesText = (persona.visual_guidelines || '').toUpperCase();
    const hasSocialInteractionRule = guidelinesText.includes('INTERAÇÃO COM PESSOAS') || guidelinesText.includes('INTERACTION WITH PEOPLE');
    const mustIncludePeople = hasSocialInteractionRule && Math.random() < 0.65;
    const socialInteractionDirective = mustIncludePeople
      ? (isPortuguese 
        ? `\nREGRA OBRIGATÓRIA NESTE CONTEÚDO - INTERAÇÃO SOCIAL:
Este conteúdo DEVE obrigatoriamente mostrar o influenciador COM OUTRAS PESSOAS na cena.
- O media_prompt DEVE incluir pelo menos 1-3 outras pessoas interagindo com o influenciador
- Exemplos: reunião, jantar, conversa, evento, networking, bastidores com outros profissionais
- PROIBIDO: fotos solo do influenciador neste conteúdo específico\n`
        : `\nMANDATORY RULE FOR THIS CONTENT - SOCIAL INTERACTION:
This content MUST show the influencer WITH OTHER PEOPLE in the scene.
- The media_prompt MUST include at least 1-3 other people interacting with the influencer
- Examples: meeting, dinner, conversation, event, networking, backstage with other professionals
- FORBIDDEN: solo photos of the influencer in this specific content\n`)
      : '';

    // 45% LUXURY ASSETS RULE for Jimmy Peixoto
    // When visual_guidelines mention luxury assets (carros, jatos, yachts), enforce them in 45% of content
    const hasLuxuryAssetsRule = guidelinesText.includes('ATIVOS DE LUXO') || guidelinesText.includes('LUXURY ASSETS') || (guidelinesText.includes('BUGATTI') && guidelinesText.includes('GULFSTREAM'));
    const mustIncludeLuxuryAssets = hasLuxuryAssetsRule && Math.random() < 0.45;
    const luxuryAssetsDirective = mustIncludeLuxuryAssets
      ? (isPortuguese 
        ? `\nREGRA OBRIGATÓRIA NESTE CONTEÚDO - ATIVOS DE LUXO:
Este conteúdo DEVE obrigatoriamente incluir um ATIVO DE LUXO visível na cena.
- O media_prompt DEVE incluir pelo menos UM dos seguintes: carro de luxo (Bugatti, Ferrari, Rolls-Royce, Lamborghini), jato privado (Gulfstream G700), yacht (Azimut, Ferretti) ou ambiente de luxo com esses elementos
- O ativo deve aparecer de forma natural e contextualizada (estacionado ao lado, no fundo, chegando ao local)
- PROIBIDO: cenas sem nenhum elemento de luxo neste conteúdo específico\n`
        : `\nMANDATORY RULE FOR THIS CONTENT - LUXURY ASSETS:
This content MUST include a visible LUXURY ASSET in the scene.
- The media_prompt MUST include at least ONE of: luxury car (Bugatti, Ferrari, Rolls-Royce, Lamborghini), private jet (Gulfstream G700), yacht (Azimut, Ferretti) or luxury setting with these elements
- The asset should appear naturally and contextualized (parked beside, in background, arriving at location)
- FORBIDDEN: scenes without any luxury element in this specific content\n`)
      : '';

    let userPrompt = "";

    if (contentType === "FeedPost") {
      if (selectedFormat === "ReelVideo") {
        userPrompt = isPortuguese
          ? `Crie um Reel (vídeo curto) no estilo: "${selectedStyle.name}"

FORMATO: ReelVideo - Script curto para vídeo vertical
LIMITE DE SCRIPT: máximo ${reelScriptChars} caracteres
LIMITE DE CAPTION: máximo ${captionTargetChars} caracteres

MEMÓRIA (NÃO REPETIR): Tópicos: ${recentTopics.slice(0, 10).join(", ") || "nenhum"}

REGRA CRÍTICA DE ALINHAMENTO VISUAL:
O "media_prompt" DEVE refletir EXATAMENTE o tema do "topic". 
- Se o tema menciona verão → cenário de verão, roupas leves
- Se o tema menciona inverno → cenário de inverno, roupas quentes
- O visual NUNCA pode contradizer o texto

REGRA OBRIGATÓRIA DE PRESENÇA DO INFLUENCIADOR:
O "media_prompt" DEVE SEMPRE incluir o influenciador visível na cena, com rosto claramente visível.
- NUNCA descreva apenas mãos, objetos ou ferramentas isolados
- O influenciador pode interagir com objetos, mas DEVE aparecer no enquadramento
- SE as DIRETRIZES VISUAIS DA PERSONA pedem interação com pessoas, o media_prompt DEVE incluir OUTRAS PESSOAS na cena (reuniões, jantares, networking, conversas, eventos)
- SE as DIRETRIZES VISUAIS DA PERSONA pedem ativos de luxo (carros, jatos, yachts), o media_prompt DEVE incluí-los quando relevante ao tema
${socialInteractionDirective}
${luxuryAssetsDirective}
Gere JSON:
{
  "topic": "Tema do reel",
  "hook_a": "Gancho inicial para captar atenção (máx 10 palavras)",
  "caption_v1": "Caption curta (máx ${captionTargetChars} chars)",
  "media_prompt": "Descrição visual ALINHADA com o topic - cenário e elementos que representem o tema",
  "script": "Script do reel com falas ou ações (máx ${reelScriptChars} chars)",
  "shot_list": "CENA 1: [ação]\\nCENA 2: [ação]\\nCENA 3: [ação]\\nCENA 4: [ação]",
  "hashtags": "#hashtag1 #hashtag2 (máx 8)",
  "cta": "CTA curto"
}`
          : `Create a Reel (short video) in the style: "${selectedStyle.name}"

FORMAT: ReelVideo - Short script for vertical video
SCRIPT LIMIT: max ${reelScriptChars} characters
CAPTION LIMIT: max ${captionTargetChars} characters

MEMORY (DO NOT REPEAT): Topics: ${recentTopics.slice(0, 10).join(", ") || "none"}

CRITICAL VISUAL ALIGNMENT RULE:
The "media_prompt" MUST reflect EXACTLY the theme in "topic".
- If topic mentions summer → summer setting, light clothes
- If topic mentions winter → winter setting, warm clothes
- The visual can NEVER contradict the text

MANDATORY INFLUENCER PRESENCE RULE:
The "media_prompt" MUST ALWAYS include the influencer visible in the scene, with face clearly visible.
- NEVER describe only hands, objects or tools in isolation
- The influencer can interact with objects, but MUST appear in the frame
- IF the PERSONA VISUAL GUIDELINES request interaction with people, the media_prompt MUST include OTHER PEOPLE in the scene (meetings, dinners, networking, conversations, events)
- IF the PERSONA VISUAL GUIDELINES request luxury assets (cars, jets, yachts), the media_prompt MUST include them when relevant to the theme
${socialInteractionDirective}
${luxuryAssetsDirective}
Generate JSON:
{
  "topic": "Reel theme",
  "hook_a": "Opening hook to capture attention (max 10 words)",
  "caption_v1": "Short caption (max ${captionTargetChars} chars)",
  "media_prompt": "Visual description ALIGNED with topic - setting and elements representing the theme",
  "script": "Reel script with lines or actions (max ${reelScriptChars} chars)",
  "shot_list": "SCENE 1: [action]\\nSCENE 2: [action]\\nSCENE 3: [action]\\nSCENE 4: [action]",
  "hashtags": "#hashtag1 #hashtag2 (max 8)",
  "cta": "Short CTA"
}`;
      } else if (selectedFormat === "Carousel") {
        userPrompt = isPortuguese
          ? `Crie um Carrossel (5 slides) no estilo: "${selectedStyle.name}"

FORMATO: Carousel - 5 slides visuais
LIMITE: máximo 8 palavras por título de slide (armazenado em shot_list)
CAPTION: máximo ${captionTargetChars} caracteres

MEMÓRIA (NÃO REPETIR): Tópicos: ${recentTopics.slice(0, 10).join(", ") || "nenhum"}

REGRA CRÍTICA DE ALINHAMENTO VISUAL:
O "media_prompt" DEVE refletir EXATAMENTE o tema do "topic". O visual NUNCA pode contradizer o texto.

REGRA ABSOLUTA - IMAGENS SEM TEXTO:
O "media_prompt" descreve APENAS elementos visuais puros (pessoas, objetos, cenários, cores).
É ESTRITAMENTE PROIBIDO incluir no media_prompt:
- Qualquer texto, palavras, letras ou números
- Referências a "Slide 1", "Slide 2", títulos ou legendas
- Instruções para adicionar texto sobreposto
- Mockups de posts ou UI de redes sociais
O texto do carrossel fica APENAS em shot_list (para referência humana), NUNCA na imagem.

Gere JSON:
{
  "topic": "Tema do carrossel",
  "hook_a": "Título do slide 1 (capa)",
  "caption_v1": "Caption curta (máx ${captionTargetChars} chars)",
  "media_prompt": "Descrição VISUAL PURA - cena, pessoas, objetos, cores, ambiente. SEM TEXTO, SEM PALAVRAS, SEM NÚMEROS",
  "shot_list": "SLIDE 1: [título curto]\\nSLIDE 2: [título curto]\\nSLIDE 3: [título curto]\\nSLIDE 4: [título curto]\\nSLIDE 5: [título curto + CTA]",
  "hashtags": "#hashtag1 #hashtag2 (máx 8)",
  "cta": "CTA no slide final"
}`
          : `Create a Carousel (5 slides) in the style: "${selectedStyle.name}"

FORMAT: Carousel - 5 visual slides
LIMIT: max 8 words per slide title (stored in shot_list)
CAPTION: max ${captionTargetChars} characters

MEMORY (DO NOT REPEAT): Topics: ${recentTopics.slice(0, 10).join(", ") || "none"}

CRITICAL VISUAL ALIGNMENT RULE:
The "media_prompt" MUST reflect EXACTLY the theme in "topic". The visual can NEVER contradict the text.

ABSOLUTE RULE - NO TEXT IN IMAGES:
The "media_prompt" describes ONLY pure visual elements (people, objects, scenes, colors).
It is STRICTLY FORBIDDEN to include in media_prompt:
- Any text, words, letters or numbers
- References to "Slide 1", "Slide 2", titles or captions
- Instructions to add text overlays
- Mockups of posts or social media UI
The carousel text goes ONLY in shot_list (for human reference), NEVER in the image.

Generate JSON:
{
  "topic": "Carousel theme",
  "hook_a": "Slide 1 title (cover)",
  "caption_v1": "Short caption (max ${captionTargetChars} chars)",
  "media_prompt": "PURE VISUAL description - scene, people, objects, colors, environment. NO TEXT, NO WORDS, NO NUMBERS",
  "shot_list": "SLIDE 1: [short title]\\nSLIDE 2: [short title]\\nSLIDE 3: [short title]\\nSLIDE 4: [short title]\\nSLIDE 5: [short title + CTA]",
  "hashtags": "#hashtag1 #hashtag2 (max 8)",
  "cta": "CTA on final slide"
}`;
      } else {
        // StaticPhoto or SelfiePhoto
        const isSelfie = selectedFormat === "SelfiePhoto";
        
        // Check if feedObjective asks for elaborated/deep content
        const wantsElaboratedText = feedObjective && (
          feedObjective.toLowerCase().includes('profund') ||
          feedObjective.toLowerCase().includes('elaborad') ||
          feedObjective.toLowerCase().includes('desenvolv') ||
          feedObjective.toLowerCase().includes('mínimo') ||
          feedObjective.toLowerCase().includes('reflexão') ||
          feedObjective.toLowerCase().includes('diálogo')
        );
        
        // For elaborated content, use higher target but cap at ABSOLUTE_MAX_CAPTION
        const effectiveCaptionTarget = wantsElaboratedText 
          ? Math.min(Math.max(captionTargetChars, 600), ABSOLUTE_MAX_CAPTION) 
          : Math.min(captionTargetChars, ABSOLUTE_MAX_CAPTION);
        
        const elaboratedInstruction = wantsElaboratedText
          ? `\nINSTRUÇÃO ESPECIAL - TEXTO COMPLETO E ELABORADO:
Este influenciador requer textos PROFUNDOS e BEM DESENVOLVIDOS.
- A caption_v1 deve ter entre ${Math.min(effectiveCaptionTarget, 600)} e ${ABSOLUTE_MAX_CAPTION} caracteres
- O texto DEVE ser COMPLETO - não pode terminar no meio de uma frase ou ideia
- Desenvolva o tema com cuidado, criando parágrafos que fluem naturalmente
- Use quebras de linha para separar pensamentos
- Convide à reflexão e ao diálogo
- NÃO seja superficial ou genérico
- Escreva como se estivesse conversando intimamente com alguém
- IMPORTANTE: O texto deve ter começo, meio e FIM. Conclua o pensamento!
`
          : `\nINSTRUÇÃO DE LIMITE:
- MÁXIMO ${ABSOLUTE_MAX_CAPTION} caracteres
- O texto DEVE ser COMPLETO - termine cada frase e ideia
- Prefira textos bem elaborados mas concisos
`;
        
        
        userPrompt = isPortuguese 
          ? `Crie um FeedPost ${isSelfie ? 'estilo selfie casual' : 'estilo foto produzida'} no formato: "${selectedStyle.name}"

${economyMode && !wantsElaboratedText ? 'MODO ECONOMIA: Gere apenas 1 caption e 1 hook.' : ''}
${elaboratedInstruction}
MEMÓRIA (NÃO REPETIR): Tópicos: ${recentTopics.slice(0, 10).join(", ") || "nenhum"}, Último CTA: "${lastCTA}"

REGRA CRÍTICA - TEXTO COMPLETO:
- O texto DEVE terminar com uma conclusão clara
- NUNCA termine no meio de uma palavra ou frase
- Se precisar, prefira um texto menor mas COMPLETO a um texto longo cortado
- MÁXIMO ABSOLUTO: ${ABSOLUTE_MAX_CAPTION} caracteres

REGRA CRÍTICA DE ALINHAMENTO VISUAL:
O "media_prompt" DEVE refletir EXATAMENTE o tema do "topic". 
- Se o topic menciona VERÃO → roupas leves, cores vibrantes, sol, praia, ambiente ao ar livre
- Se o topic menciona INVERNO → roupas quentes, cores escuras, ambiente aconchegante
- Se o topic menciona exercício → roupa fitness, movimento, suor
- O visual NUNCA pode contradizer o texto (ex: "tendências de verão" com roupa de inverno é PROIBIDO)

REGRA OBRIGATÓRIA DE PRESENÇA DO INFLUENCIADOR:
O "media_prompt" DEVE SEMPRE incluir o influenciador visível na cena, com rosto claramente visível.
- NUNCA descreva apenas mãos, objetos ou ferramentas isolados
- O influenciador pode interagir com objetos, mas DEVE aparecer no enquadramento
- SE as DIRETRIZES VISUAIS DA PERSONA pedem interação com pessoas, o media_prompt DEVE incluir OUTRAS PESSOAS na cena (reuniões, jantares, networking, conversas, eventos)
- SE as DIRETRIZES VISUAIS DA PERSONA pedem ativos de luxo (carros, jatos, yachts), o media_prompt DEVE incluí-los quando relevante ao tema
${socialInteractionDirective}
${luxuryAssetsDirective}
Gere JSON:
{
  "topic": "Tema específico (diferente dos recentes)",
  "hook_a": "Gancho curto (máx 12 palavras)",
  "caption_v1": "Texto ${wantsElaboratedText ? 'elaborado e profundo (600-' + ABSOLUTE_MAX_CAPTION + ' chars)' : 'bem elaborado mas conciso'} - DEVE ser COMPLETO, com começo, meio e fim",
  "media_prompt": "Descrição visual ALINHADA com o topic - inclua elementos específicos que representem o tema (estação, atividade, contexto)",
  "hashtags": "#hashtag1 #hashtag2 (máx 10)",
  "cta": "CTA humano e leve"
}`
          : `Create a FeedPost ${isSelfie ? 'casual selfie style' : 'produced photo style'} in the format: "${selectedStyle.name}"

${economyMode && !wantsElaboratedText ? 'ECONOMY MODE: Generate only 1 caption and 1 hook.' : ''}
${wantsElaboratedText ? '\nSPECIAL INSTRUCTION - COMPLETE ELABORATED TEXT:\nThis influencer requires DEEP and DEVELOPED texts.\n- caption_v1 should be between 600 and ' + ABSOLUTE_MAX_CAPTION + ' characters\n- The text MUST be COMPLETE - never end mid-sentence\n- Develop the theme carefully, creating naturally flowing paragraphs\n- Use line breaks to separate thoughts\n- Invite reflection and dialogue\n- DO NOT be superficial or generic\n- Write as if having an intimate conversation\n- IMPORTANT: Conclude your thoughts properly!\n' : '\nINSTRUCTION:\n- MAXIMUM ' + ABSOLUTE_MAX_CAPTION + ' characters\n- Text MUST be COMPLETE - finish each sentence and idea\n- Prefer well-crafted but concise texts\n'}
MEMORY (DO NOT REPEAT): Topics: ${recentTopics.slice(0, 10).join(", ") || "none"}, Last CTA: "${lastCTA}"

CRITICAL RULE - COMPLETE TEXT:
- The text MUST end with a clear conclusion
- NEVER end mid-word or mid-sentence
- If needed, prefer a shorter but COMPLETE text over a long truncated one
- ABSOLUTE MAXIMUM: ${ABSOLUTE_MAX_CAPTION} characters

CRITICAL VISUAL ALIGNMENT RULE:
The "media_prompt" MUST reflect EXACTLY the theme in "topic".
- If topic mentions SUMMER → light clothes, vibrant colors, sun, beach, outdoor setting
- If topic mentions WINTER → warm clothes, dark colors, cozy environment
- If topic mentions exercise → fitness wear, movement, sweat
- The visual can NEVER contradict the text (e.g., "summer trends" with winter clothes is FORBIDDEN)

MANDATORY INFLUENCER PRESENCE RULE:
The "media_prompt" MUST ALWAYS include the influencer visible in the scene, with face clearly visible.
- NEVER describe only hands, objects or tools in isolation
- The influencer can interact with objects, but MUST appear in the frame
- IF the PERSONA VISUAL GUIDELINES request interaction with people, the media_prompt MUST include OTHER PEOPLE in the scene (meetings, dinners, networking, conversations, events)
- IF the PERSONA VISUAL GUIDELINES request luxury assets (cars, jets, yachts), the media_prompt MUST include them when relevant to the theme

Generate JSON:
{
  "topic": "Specific theme (different from recent)",
  "hook_a": "Short hook (max 12 words)",
  "caption_v1": "${wantsElaboratedText ? 'Elaborated and deep text (600-' + ABSOLUTE_MAX_CAPTION + ' chars)' : 'Well-crafted but concise text'} - MUST be COMPLETE, with beginning, middle and end",
  "media_prompt": "Visual description ALIGNED with topic - include specific elements representing the theme (season, activity, context)",
  "hashtags": "#hashtag1 #hashtag2 (max 10)",
  "cta": "Human and light CTA"
}`;
      }
    } else if (contentType === "Story") {
      // SINGLE SCREEN STORY - Version 2 rules
      userPrompt = isPortuguese
        ? `Crie um Story SINGLE SCREEN para hoje.

REGRA ABSOLUTA: Story é UMA ÚNICA TELA. 
PROIBIDO: "Tela 1", "Tela 2", "Slide", "Frame", numeração, múltiplos blocos.

FORMATO: Uma frase principal + CTA curto opcional
LIMITE: máximo 120 caracteres TOTAL

MEMÓRIA: Tópicos recentes: ${recentTopics.slice(0, 10).join(", ") || "nenhum"}

REGRA CRÍTICA DE ALINHAMENTO VISUAL:
O "media_prompt" DEVE refletir EXATAMENTE o tema do "topic". 
- Se é sobre moda verão → roupas leves, cores claras, sol
- Se é sobre treino → roupa fitness, movimento, energia
- O visual NUNCA pode contradizer o texto

REGRA OBRIGATÓRIA DE PRESENÇA DO INFLUENCIADOR:
O "media_prompt" DEVE SEMPRE incluir o influenciador visível na cena, com rosto claramente visível.
- NUNCA descreva apenas mãos, objetos ou ferramentas sem o influenciador
- O influenciador pode estar segurando, demonstrando ou interagindo com objetos, mas DEVE aparecer no enquadramento
- SE as DIRETRIZES VISUAIS DA PERSONA pedem interação com pessoas, o media_prompt DEVE incluir OUTRAS PESSOAS na cena (reuniões, jantares, networking, conversas, eventos)
- SE as DIRETRIZES VISUAIS DA PERSONA pedem ativos de luxo (carros, jatos, yachts), o media_prompt DEVE incluí-los quando relevante
- Exemplo ERRADO: "mãos consertando uma torneira"
- Exemplo CORRETO: "CEO em reunião com 3 executivos em sala de conferência moderna, conversando ao redor de uma mesa"
${socialInteractionDirective}
${luxuryAssetsDirective}

REGRA DE LISTAS/MÚLTIPLOS:
Se o topic menciona números (ex: "5 maneiras", "3 dicas", "X formas"):
- O media_prompt DEVE mostrar MÚLTIPLOS elementos visuais
- Exemplo: "5 maneiras de usar vestido preto" → mostrar grid/composição com 5 looks diferentes ou 5 elementos visuais representando variedade
- NUNCA mostre apenas 1 item quando o texto promete vários

EXEMPLO CORRETO:
"Cansado da rotina? Um pequeno treino já muda o seu dia. ☀️"

Gere JSON:
{
  "topic": "Tema do story",
  "caption_v1": "Frase única e impactante (máx 120 chars)",
  "media_prompt": "Descrição visual ALINHADA com o topic - se menciona lista/números, inclua múltiplos elementos visuais representando variedade",
  "hashtags": "",
  "cta": "CTA curto (ex: Salva!)"
}`
        : `Create a SINGLE SCREEN Story for today.

ABSOLUTE RULE: Story is ONE SINGLE SCREEN.
PROHIBITED: "Screen 1", "Screen 2", "Slide", "Frame", numbering, multiple blocks.

FORMAT: One main sentence + optional short CTA
LIMIT: max 120 characters TOTAL

MEMORY: Recent topics: ${recentTopics.slice(0, 10).join(", ") || "none"}

CRITICAL VISUAL ALIGNMENT RULE:
The "media_prompt" MUST reflect EXACTLY the theme in "topic".
- If about summer fashion → light clothes, bright colors, sun
- If about workout → fitness wear, movement, energy
- The visual can NEVER contradict the text

MANDATORY INFLUENCER PRESENCE RULE:
The "media_prompt" MUST ALWAYS include the influencer visible in the scene, with face clearly visible.
- NEVER describe only hands, objects or tools without the influencer
- The influencer can be holding, demonstrating or interacting with objects, but MUST appear in the frame
- IF the PERSONA VISUAL GUIDELINES request interaction with people, the media_prompt MUST include OTHER PEOPLE in the scene (meetings, dinners, networking, conversations, events)
- IF the PERSONA VISUAL GUIDELINES request luxury assets (cars, jets, yachts), the media_prompt MUST include them when relevant
- WRONG example: "hands fixing a faucet"
- CORRECT example: "CEO in meeting with 3 executives in modern conference room, conversing around a table"
${socialInteractionDirective}
${luxuryAssetsDirective}

LIST/MULTIPLE ITEMS RULE:
If the topic mentions numbers (e.g., "5 ways", "3 tips", "X ideas"):
- The media_prompt MUST show MULTIPLE visual elements
- Example: "5 ways to wear a black dress" → show a grid/composition with 5 different looks or 5 visual elements representing variety
- NEVER show just 1 item when the text promises multiple

CORRECT EXAMPLE:
"Tired of routine? A small workout changes your day. ☀️"

Generate JSON:
{
  "topic": "Story theme",
  "caption_v1": "Single impactful sentence (max 120 chars)",
  "media_prompt": "Visual description ALIGNED with topic - if mentions list/numbers, include multiple visual elements representing variety",
  "hashtags": "",
  "cta": "Short CTA (e.g., Save!)"
}`;
    }

    // Helper to detect truncated text (ends with incomplete words/phrases)
    function isTruncatedText(text: string, minLength: number): boolean {
      if (!text) return true;
      
      const trimmed = text.trim();
      
      // Check if text ends with patterns indicating truncation
      const truncationPatterns = [
        /\w{3,}\.\.\.$/,           // ends with word...
        /\s\w{1,3}\.\.\.$/,        // ends with short word...
        /[a-záéíóúàèìòùâêîôûãõç]$/i,  // ends mid-word (no punctuation)
        // Common incomplete words/prepositions at end
        /\s(que|de|da|do|em|com|para|por|um|uma|o|a|e|é|ao|na|no|os|as|se|ou|mas|mais|muito|quando|como|porque|então|assim|também|ainda|sempre|nunca|onde|qual|quem|isso|isto|aqui|ali|lá|já|agora|depois|antes|sobre|entre|desde|até|sem|sob|contra|após|segundo|conforme|mediante|durante|perante|ante|caso|embora|porém|contudo|todavia|entretanto|nem|não|só|apenas|somente|simp|simpl|simple|simplesm|simplesme|simplesmen|simplesment)$/i,
        /\s[a-záéíóúàèìòùâêîôûãõç]{1,5}$/i,  // ends with incomplete short word
      ];
      
      if (truncationPatterns.some(pattern => pattern.test(trimmed))) {
        return true;
      }
      
      // Check if text ends with proper conclusion (punctuation, emoji, etc.)
      const properEndingPatterns = [
        /[.!?]$/,           // ends with period, exclamation, or question mark
        /[.!?]\s*[\u{1F300}-\u{1F9FF}]$/u,  // ends with punctuation + emoji
        /[\u{1F300}-\u{1F9FF}]$/u,  // ends with emoji
        /[.!?]\s*[""]$/,    // ends with punctuation + quote
        /"$/,               // ends with closing quote (after sentence)
      ];
      
      const hasProperEnding = properEndingPatterns.some(pattern => pattern.test(trimmed));
      
      // For elaborated texts (minLength >= 500), require proper ending
      if (minLength >= 500 && !hasProperEnding) {
        return true;
      }
      
      // Check minimum length requirement
      if (trimmed.length < minLength) {
        return true;
      }
      
      return false;
    }

    // Retry logic - reduced to 3 attempts to save credits
    const MAX_RETRIES = 3;
    let lastError: Error | null = null;
    let content: string | null = null;
    let parsed: any = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        console.log(`AI API attempt ${attempt}/${MAX_RETRIES}...`);
        
        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash-lite", // Using lighter model to save credits
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ],
            max_tokens: 2048, // Reduced - captions are max 2000 chars anyway
          }),
        });

        if (!response.ok) {
          if (response.status === 429) {
            return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
              status: 429,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          if (response.status === 402) {
            return new Response(JSON.stringify({ error: "Payment required. Please add credits." }), {
              status: 402,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          const errorText = await response.text();
          console.error(`AI gateway error (attempt ${attempt}):`, response.status, errorText);
          throw new Error(`AI gateway error: ${response.status}`);
        }

        const responseText = await response.text();
        if (!responseText || responseText.trim() === '') {
          throw new Error("Empty response from AI gateway");
        }

        const data = JSON.parse(responseText);
        content = data.choices?.[0]?.message?.content;

        if (!content) {
          throw new Error("No content received from AI");
        }

        // Parse JSON early to validate completeness
        let cleanContent = content.trim();
        if (cleanContent.startsWith("```json")) cleanContent = cleanContent.slice(7);
        else if (cleanContent.startsWith("```")) cleanContent = cleanContent.slice(3);
        if (cleanContent.endsWith("```")) cleanContent = cleanContent.slice(0, -3);
        cleanContent = cleanContent.trim();
        
        try {
          parsed = JSON.parse(cleanContent);
        } catch {
          // Try JSON repair
          console.log("Attempting JSON repair...");
          let repaired = cleanContent;
          const quoteCount = (repaired.match(/"/g) || []).length;
          if (quoteCount % 2 !== 0) repaired += '"';
          const openBraces = (repaired.match(/{/g) || []).length;
          const closeBraces = (repaired.match(/}/g) || []).length;
          for (let i = 0; i < openBraces - closeBraces; i++) repaired += '}';
          parsed = JSON.parse(repaired);
        }

        // TRUNCATION VALIDATION: Check if caption is complete
        const minCaptionLength = captionTargetChars >= 600 ? 550 : (captionTargetChars >= 300 ? 250 : 50);
        
        if (parsed.caption_v1 && isTruncatedText(parsed.caption_v1, minCaptionLength)) {
          const currentLength = parsed.caption_v1?.length || 0;
          console.log(`[GenerateContent] TRUNCATED CAPTION DETECTED (attempt ${attempt}): length=${currentLength}, min=${minCaptionLength}, ends="${parsed.caption_v1?.slice(-30)}"`);
          
          if (attempt < MAX_RETRIES) {
            const delay = Math.pow(2, attempt) * 500;
            console.log(`Retrying due to truncation in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue; // Retry
          } else {
            console.log(`[GenerateContent] WARNING: Accepting truncated content after ${MAX_RETRIES} attempts`);
          }
        }

        // Success - break out of retry loop
        console.log(`[GenerateContent] Valid response received: caption length=${parsed.caption_v1?.length || 0}`);
        break;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        console.error(`AI API attempt ${attempt} failed:`, lastError.message);
        
        if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt) * 500;
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    if (!content || !parsed) {
      throw lastError || new Error("Failed to get AI response after retries");
    }

    console.log("Raw AI response:", content.substring(0, 500));

    // ========== AUDIT: Record text generation ==========
    // Get last content for similarity comparison
    const lastCaption = recentContent?.[0]?.topic || '';
    const textSimilarityScore = calculateTextSimilarity(parsed.caption_v1 || '', lastCaption);
    const isSimilarityAlert = textSimilarityScore > 0.5;

    await recordAuditEntry(supabase, {
      influencer_id: influencerId,
      influencer_handle: persona?.instagram_handle || name,
      influencer_name: name,
      generation_type: 'manual',
      step: 'text_prompt',
      prompt_parts: {
        persona_snippet: extractPersonaSnippet(persona),
        theme: parsed.topic,
        variation_directives: buildVariationDirectivesAudit(creativeConstraints),
        format_rules: `Format: ${selectedFormat}, Style: ${selectedStyle.id}`,
        creative_memory: creativeMemory?.slice(0, 3),
        blocked_elements: {
          directions: creativeConstraints.blockedDirections,
          framings: creativeConstraints.blockedFramings,
          emotions: creativeConstraints.blockedEmotions,
          structures: creativeConstraints.blockedStructures,
        },
        angelica_overrides: isAngelica ? 'Applied' : 'N/A',
        global_rules: 'Applied',
      },
      final_prompt: `SYSTEM:\n${systemPrompt.substring(0, 1000)}...\n\nUSER:\n${userPrompt.substring(0, 1000)}...`,
      provider: 'lovable-ai',
      model: 'google/gemini-2.5-flash-lite',
      params: {
        temperature: undefined,
        max_tokens: 2048,
      },
      output_text: parsed.caption_v1?.substring(0, 500),
      meta: {
        text_similarity_score: textSimilarityScore,
        similarity_alert: isSimilarityAlert,
        topic_generated: parsed.topic,
        recent_topics: recentTopics.slice(0, 5),
        economy_mode: economyMode,
        caption_target_chars: captionTargetChars,
      },
    });
    // ========== END AUDIT ==========

    // Truncate captions to limits and track if truncated
    let wasTruncated = false;
    let storySanitized = false;
    
    // SINGLE SCREEN VALIDATION: Validate ALL content for multi-screen references
    let hasMultiScreenViolation = false;
    
    // Check caption for multi-screen patterns
    if (parsed.caption_v1 && detectMultiScreenContent(parsed.caption_v1)) {
      hasMultiScreenViolation = true;
      console.log('[GenerateContent] Multi-screen violation detected in caption_v1');
    }
    
    // STORY SINGLE SCREEN: Sanitize Story content for version 2
    if (contentType === "Story" && parsed.caption_v1) {
      const sanitizeResult = sanitizeStoryText(parsed.caption_v1);
      parsed.caption_v1 = sanitizeResult.text;
      storySanitized = sanitizeResult.sanitized;
      hasMultiScreenViolation = hasMultiScreenViolation || sanitizeResult.hasMultiScreen;
      
      // Also sanitize media_prompt for single scene
      if (parsed.media_prompt) {
        const mediaResult = sanitizeStoryText(parsed.media_prompt);
        parsed.media_prompt = mediaResult.text.length > 0 ? mediaResult.text : parsed.media_prompt;
        hasMultiScreenViolation = hasMultiScreenViolation || mediaResult.hasMultiScreen;
      }
      
      if (storySanitized) {
        console.log('[GenerateContent] Story text sanitized for SingleScreen format');
      }
    }
    
    // Log multi-screen violation if detected
    if (hasMultiScreenViolation) {
      console.log('[GenerateContent] WARNING: Multi-screen content detected and sanitized');
    }
    
    // IDENTITY CONSISTENCY: Determine includes_creator_face based on format/topic
    const includesCreatorFace = shouldIncludeCreatorFace(selectedFormat, niche, parsed.topic || "");
    
    // Only apply absolute max limit, don't truncate well-formed content
    if (parsed.caption_v1 && parsed.caption_v1.length > ABSOLUTE_MAX_CAPTION) {
      console.log(`[GenerateContent] Caption exceeds max (${parsed.caption_v1.length}>${ABSOLUTE_MAX_CAPTION}), truncating...`);
      const result = truncateText(parsed.caption_v1, ABSOLUTE_MAX_CAPTION);
      parsed.caption_v1 = result.text;
      wasTruncated = true;
    }
    
    // v2 and v3 removed - only v1 is used for publishing
    if (parsed.script && scriptTargetChars && parsed.script.length > scriptTargetChars) {
      const result = truncateText(parsed.script, scriptTargetChars);
      parsed.script = result.text;
      wasTruncated = wasTruncated || result.truncated;
    }

    // PRESERVE VISUAL MODE: If updating existing content, only update text fields
    if (preserveVisual && existingContentId) {
      console.log(`[GenerateContent] Preserve visual mode - updating text only for ${existingContentId}`);
      
      const { data: updated, error: updateError } = await supabase
        .from("content_items")
        .update({
          topic: parsed.topic,
          hook_a: parsed.hook_a || null,
          hook_b: null,
          caption_v1: parsed.caption_v1,
          caption_v2: null,
          caption_v3: null,
          hashtags: parsed.hashtags,
          cta: parsed.cta,
          // DO NOT update visual fields - preserve existing visual
          // DO NOT update media_prompt - keep original
        })
        .eq("id", existingContentId)
        .select()
        .single();

      if (updateError) {
        console.error("Update error:", updateError);
        throw new Error(`Database error: ${updateError.message}`);
      }

      // Log text-only regeneration
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "ContentGenerated",
        message: `${contentType} text regenerated (visual preserved)`,
        payload: {
          content_id: existingContentId,
          type: contentType,
          preserveVisual: true,
          topic: parsed.topic,
        },
      });

      console.log(`[GenerateContent] Text-only regeneration complete for ${existingContentId}`);

      return new Response(JSON.stringify({ 
        success: true, 
        content: updated,
        preserveVisual: true,
        textOnly: true,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // NOTE: Duplicate check REMOVED - Admin can generate content multiple times per day
    // The scheduling/publishing logic handles timing rules, not content generation
    console.log(`[GenerateContent] Creating new ${contentType} for ${name} on ${today} (no duplicate check)`);


    // Build media prompt based on format
    const mediaPrompt = parsed.media_prompt || getMediaPromptForFormat(selectedFormat, parsed.topic, persona.visual_guidelines || "");

    // Get settings for visual provider
    const visualProviderDefault = settings?.visual_provider_default || "LovableAI";

    // Insert content item with auto-queue for visual
    // visual_rules_version = 2 enables Visual Semantic Guard for new items
    // story_rules_version = 2 enables SingleScreen format for Stories
    const { data: inserted, error: insertError } = await supabase
      .from("content_items")
      .insert({
        influencer_id: influencerId,
        type: contentType,
        topic: parsed.topic,
        hook_a: parsed.hook_a || null,
        hook_b: null,
        caption_v1: parsed.caption_v1,
        caption_v2: null,
        caption_v3: null,
        media_prompt: mediaPrompt,
        hashtags: parsed.hashtags,
        cta: parsed.cta,
        status: "Draft",
        day_key: today,
        format_type: selectedStyle.id,
        format: selectedFormat,
        caption_target_chars: captionTargetChars,
        script_target_chars: scriptTargetChars,
        shot_list: parsed.shot_list || null,
        overlays: contentType === "Story" ? null : (parsed.overlays || null), // No overlays for SingleScreen Stories
        language: resolvedLanguage,
        timezone: "America/Sao_Paulo",
        visual_asset_type: selectedFormat === "ReelVideo" ? "Video" : "Image",
        // AUTO-QUEUE: Set visual status to queued immediately
        visual_status: "VisualQueued",
        visual_provider: visualProviderDefault,
        // NEW: Version 2 enables Visual Semantic Guard
        visual_rules_version: 2,
        // NEW: Version 2 enables Story SingleScreen format
        story_rules_version: 2,
        // NEW: Version 2 enables Identity Pack consistency
        identity_rules_version: 2,
        // IDENTITY CONSISTENCY: Track if this content should include creator face
        includes_creator_face: includesCreatorFace,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error(`Database error: ${insertError.message}`);
    }

    // ========== SAVE CREATIVE MEMORY ==========
    // Extract and save creative metadata for this content
    const creativeMetadata = extractCreativeMetadata(
      parsed, 
      selectedFormat,
      creativeConstraints.blockedDirections,
      creativeConstraints.blockedFramings,
      creativeConstraints.blockedEmotions,
      creativeConstraints.blockedStructures
    );

    const { error: memoryError } = await supabase
      .from("influencer_creative_memory")
      .insert({
        influencer_id: influencerId,
        content_item_id: inserted.id,
        body_direction: creativeMetadata.body_direction,
        framing_type: creativeMetadata.framing_type,
        dominant_emotion: creativeMetadata.dominant_emotion,
        text_structure: creativeMetadata.text_structure,
      });

    if (memoryError) {
      console.error("Creative memory save error:", memoryError);
      // Don't fail the request, just log
    } else {
      console.log(`[CreativeMemory] Saved: direction=${creativeMetadata.body_direction}, framing=${creativeMetadata.framing_type}, emotion=${creativeMetadata.dominant_emotion}, structure=${creativeMetadata.text_structure}`);
      
      // Cleanup: Keep only last 5 entries per influencer (expanded from 3 for better anti-repetition)
      const { data: oldMemories } = await supabase
        .from("influencer_creative_memory")
        .select("id")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false })
        .range(5, 100); // Get entries beyond the 5 most recent

      if (oldMemories && oldMemories.length > 0) {
        const idsToDelete = oldMemories.map(m => m.id);
        await supabase
          .from("influencer_creative_memory")
          .delete()
          .in("id", idsToDelete);
        console.log(`[CreativeMemory] Cleaned up ${idsToDelete.length} old entries`);
      }
    }
    // ========== END SAVE CREATIVE MEMORY ==========

    // ========== UPDATE AGENT MEMORY (DEEP PERSONA) ==========
    if (deepContext.hasData && parsed.topic) {
      // Detect brand/restaurant/place from topic and assets
      const topicLower = (parsed.topic || "").toLowerCase();
      const relevantAssets = getRelevantAssets(deepContext, parsed.topic, contentType);
      const brandFromAsset = relevantAssets.find((a: any) => a.brand)?.brand;
      const restaurantFromAsset = relevantAssets.find((a: any) => 
        a.context?.toLowerCase().includes("restaurante") || a.context?.toLowerCase().includes("restaurant")
      )?.name;

      await updateAgentMemoryAfterContent(supabase, influencerId, {
        topic: parsed.topic,
        brand: brandFromAsset || undefined,
        restaurant: restaurantFromAsset || undefined,
      });
    }
    // ========== END UPDATE AGENT MEMORY ==========

    // ========== AUTO-APPROVE ==========
    // Check if influencer has auto_approve_enabled and approve immediately
    const { data: autoApproveResult, error: autoApproveError } = await supabase
      .rpc('auto_approve_content', {
        _content_id: inserted.id,
        _influencer_id: influencerId,
      });

    if (autoApproveError) {
      console.error('[GenerateContent] Auto-approve error:', autoApproveError);
    } else {
      const approveResult = autoApproveResult as any;
      if (approveResult?.approved) {
        console.log(`[GenerateContent] Content ${inserted.id} auto-approved`);
        // Update local reference so downstream code sees the new status
        inserted.status = 'Approved';
        inserted.approval_status = 'AutoApproved';
      } else {
        console.log(`[GenerateContent] Content ${inserted.id} pending approval: ${approveResult?.method}`);
      }
    }
    // ========== END AUTO-APPROVE ==========

    // AUTO-QUEUE: Create VisualJob for this content item
    const { error: jobError } = await supabase
      .from("visual_jobs")
      .insert({
        content_item_id: inserted.id,
        influencer_id: influencerId,
        status: "Queued",
        provider: visualProviderDefault,
        attempts: 0,
      });

    if (jobError) {
      console.error("VisualJob creation error:", jobError);
      // Don't fail the whole request, just log
    } else {
      console.log(`VisualJob auto-queued for content ${inserted.id}`);
      
      // Log visual queue activity
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "ContentGenerated",
        message: `Visual auto-queued for ${contentType}`,
        payload: {
          action: "VisualQueued",
          content_id: inserted.id,
          influencer_handle: name,
        },
      });
    }

    // ========== CONSUME CREDITS AND WEEKLY SLOTS (UNIFIED) ==========
    if (!skipSubscriptionCheck) {
      // Get client_id for this influencer (from N:N junction)
      const { data: clientLink } = await supabase
        .from('influencer_clients')
        .select('client_id')
        .eq('influencer_id', influencerId)
        .limit(1)
        .maybeSingle();

      // Use centralized idempotent debit function
      const { data: debitResult, error: debitError } = await supabase
        .rpc('debit_content_delivery', {
          _content_id: inserted.id,
          _influencer_id: influencerId,
          _content_type: contentType,
          _source: 'content_factory',
          _client_id: clientLink?.client_id || null
        });

      if (debitError) {
        console.error('[GenerateContent] Error in debit_content_delivery:', debitError);
      } else {
        const result = debitResult as any;
        if (result?.success) {
          console.log(`[GenerateContent] Credit debited: ${result.credit_type} for ${influencerId} (event: ${result.event_id})`);
        } else {
          console.log(`[GenerateContent] Debit skipped: ${result?.reason} - ${result?.message}`);
        }
      }

      // Consume weekly slot (kept separate as cadence mechanism)
      const { error: slotError } = await supabase
        .rpc('consume_weekly_slot', {
          _influencer_id: influencerId,
          _content_type: contentType
        });

      if (slotError) {
        console.error('[GenerateContent] Error consuming weekly slot:', slotError);
      }
    }
    // ========== END CONSUME CREDITS AND WEEKLY SLOTS ==========

    // Log content generation success
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ContentGenerated",
      message: `${contentType} (${selectedFormat}) generated for ${name}`,
      payload: {
        content_id: inserted.id,
        type: contentType,
        format: selectedFormat,
        topic: parsed.topic,
        caption_target_chars: captionTargetChars,
        economy_mode: economyMode,
        day_key: today,
        language: resolvedLanguage,
      },
    });

    // Log if truncated
    if (wasTruncated) {
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "ContentGenerated",
        message: `Caption truncated to fit limits`,
        payload: { action: "CostLimitTruncated", content_id: inserted.id },
      });
    }

    // Log if Story was sanitized for SingleScreen
    if (storySanitized) {
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "StoryTextSanitized",
        message: `Story text sanitized for SingleScreen format`,
        payload: { 
          content_id: inserted.id,
          story_rules_version: 2 
        },
      });
    }

    console.log(`${contentType} (${selectedFormat}) generated for ${name}`);

    return new Response(JSON.stringify({ 
      success: true, 
      content: inserted,
      format: selectedFormat,
      style: selectedStyle,
      economyMode,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in generate-content:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
