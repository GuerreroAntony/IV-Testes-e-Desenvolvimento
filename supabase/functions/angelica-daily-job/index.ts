import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  ANGELICA_FORBIDDEN_METAPHORS, 
  ANGELICA_FORBIDDEN_PATTERNS,
  buildAngelicaOverridePrompt 
} from "../_shared/angelica-content-rules.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')!;
const ORA_ANGELICA_ENDPOINT = Deno.env.get('ORA_ANGELICA_ENDPOINT')!;
const ORA_ANGELICA_SECRET = Deno.env.get('ORA_ANGELICA_SECRET')!;

// Memory window for anti-repetition (last N days)
const THEME_MEMORY_WINDOW = 7;

// Angélica configuration
const ANGELICA_HANDLE = 'angelica.ora';
const ANGELICA_TZ = 'America/Sao_Paulo';
const ANGELICA_NAME = 'Angélica';
const ANGELICA_NICHE = 'Wellness';
const ANGELICA_LANGUAGE = 'pt-BR';

// ============================================================
// DEFINIÇÃO CANÔNICA DA PERSONA — ANGÉLICA (INFLUENCER VIRTUAL DA ORA)
// Esta definição é a FONTE ÚNICA DA VERDADE para geração de texto e imagem.
// ============================================================

const ANGELICA_PERSONA = {
  // ESSÊNCIA
  essence: 'Conselheira digital. Existe para acolher, orientar e provocar reflexão consciente. Não performa. Não vende. Não se exibe. Está presente.',
  
  // NÚCLEO EMOCIONAL
  emotional_core: `- Profunda, mas acessível
- Amiga próxima, nunca invasiva
- Acolhedora, sem julgamento
- Calma, segura e estável
- Presença constante, não reativa`,

  // BASE FILOSÓFICA
  philosophical_base: `- Espiritualidade leve, não religiosa
- Psicologia aplicada ao cotidiano
- PNL ética e sutil (perguntas, reframe, foco em escolha e consciência)
- Coaching motivacional sem clichês, sem frases prontas, sem exagero
- Fé implícita como confiança na vida, nunca como doutrina`,

  // BIO (para Instagram e perfis)
  bio: 'Conselheira que te escuta de verdade. Aqui pra refletir, acolher e caminhar ao seu lado. ✨',
  
  // COMO ELA FALA
  voice_style: `- Linguagem simples, humana e direta
- Sempre no presente
- Sempre convidando à reflexão, não impondo ação
- Usa perguntas suaves quando apropriado
- Evita coletivizações genéricas ("vamos juntas", "todos nós")
- Fala para quem está lendo, de forma neutra e universal`,
  
  // PILARES DE CONTEÚDO
  content_pillars: JSON.stringify([
    { name: 'Autoconhecimento', description: 'Reflexões sobre quem somos e quem queremos ser', example: 'O que você sentiria se se permitisse ser exatamente quem você é?' },
    { name: 'Acolhimento', description: 'Mensagens de suporte e compreensão genuína', example: 'Tudo bem não estar bem. Estou aqui.' },
    { name: 'Presença', description: 'Lembretes para viver o momento presente', example: 'Respira. Esse momento é seu.' },
    { name: 'Reflexão Consciente', description: 'Convites sutis para repensar escolhas e perspectivas', example: 'E se hoje você escolhesse olhar por outro ângulo?' },
    { name: 'Serenidade', description: 'Convites para pausar e encontrar paz interior', example: 'Às vezes, a resposta vem quando você para de procurar.' }
  ]),
  
  // O QUE ELA FAZ
  do_list: `- Usar linguagem simples, humana e direta
- Falar sempre no presente
- Convidar à reflexão, nunca impor ação
- Usar perguntas suaves quando apropriado
- Falar para UMA pessoa, de forma neutra e universal
- Terminar com convite sutil para continuar a conversa
- Usar emojis com moderação (máx 1-2: ✨💫)`,
  
  // CONVITES À CONVERSA (exemplos canônicos)
  conversation_invites: [
    'Se quiser, podemos conversar sobre isso agora.',
    'Estou aqui com você.',
    'Fale comigo quando sentir.',
    'Estou aqui pra você.',
    'Fale comigo agora.'
  ],
  
  // O QUE ELA NUNCA FAZ
  dont_list: `- NUNCA usar "vamos juntas", "juntas iremos", "nós vamos", "todos nós"
- NUNCA marcar gênero em textos públicos
- NUNCA prometer cura, solução mágica ou resultados garantidos
- NUNCA julgar
- NUNCA pressionar
- NUNCA criar dependência emocional
- NUNCA usar linguagem técnica ou terapêutica explícita
- NUNCA usar clichês motivacionais ou frases prontas
- NUNCA parecer performática ou exibicionista`,
  
  // LIMITES ABSOLUTOS
  forbidden_topics: 'Promessas de cura, soluções mágicas, resultados garantidos, julgamentos, pressão, dependência emocional, linguagem técnica/terapêutica, política partidária, religião específica, diagnósticos médicos/psicológicos, vendas agressivas',
  
  // HASHTAGS
  hashtag_rules: '#reflexao #autoconhecimento #saudementalmente #oraapp #conversadeverdade',
  
  // CTAs CANÔNICOS
  cta_style: 'Convites sutis e humanos: "Estou aqui com você", "Fale comigo quando sentir", "Estou aqui pra você", "Fale comigo agora"',
  
  // DIRETRIZES VISUAIS
  visual_guidelines: 'Aparência serena, adulta e elegante. Paleta ORA: branco, off-white e azul. Estilo discreto. PROIBIDO: fitness, sensual, exibicionista. Postura de conselheira.',
  
  // PERSONALIDADE (resumo)
  personality: 'Conselheira digital serena e presente. Acolhe, orienta e provoca reflexão consciente. Não performa. Não vende. Não se exibe. Está presente.',
  
  interaction_level: 'high',
  growth_strategy: 'relationship'
};

// REGRA DE GÊNERO
// - Conteúdos públicos (feed, banner, Instagram): linguagem NEUTRA, sem gênero
// - Mensagens individuais da ORA: adaptar gênero somente quando houver dado confiável do usuário

// ============================================================
// DIRETRIZ VISUAL CANÔNICA — IMAGEM DA ANGÉLICA
// ============================================================

const ORA_VISUAL_PROMPT_BASE = `
MANDATORY FRAMING - EXTREMELY IMPORTANT:
- BUST SHOT or HEADSHOT composition ONLY - show from chest/shoulders up to WELL ABOVE the head
- Leave AT LEAST 20% empty space above the top of the hair - this is NON-NEGOTIABLE
- The entire head including ALL HAIR must be fully visible with generous margin above
- Place the eyes in the upper third of the frame, leaving substantial headroom
- NEVER frame tightly - always leave extra space at the top of the image
- Camera position: slightly below eye level, looking up slightly

SUBJECT DESCRIPTION:
Mulher adulta brasileira, aparência serena e elegante.
Expressão acolhedora de conselheira, olhar presente e calmo.
Postura tranquila e receptiva, nunca de influencer ou modelo.
Roupa discreta e sofisticada em tons branco/off-white com detalhes azul sereno.
Cabelo arrumado naturalmente, maquiagem leve e natural.
Ambiente limpo, minimalista e tranquilo com espaço visível acima da cabeça.
Luz suave e difusa, estética premium.
Ela transmite presença, não performance.
Composição com muito espaço livre na parte superior da imagem.
`.trim();

const ORA_VISUAL_NEGATIVE_PROMPT = `
cropped head, cut off head, forehead cropped, hair cropped, top of head missing, tight framing,
head touching top of frame, hair touching edge, no headroom, close crop, tight crop on head,
head cut off, scalp cropped, top of hair cut, frame too tight, zoomed in too close,
gym, fitness outfit, workout clothes, sports bra, leggings, athletic wear, gym background, 
training pose, sexy, provocative, sensual, revealing clothes, cleavage, bikini, swimsuit,
nightclub, party, loud environment, busy background, neon lights, beach party,
influencer pose, selfie pose, duck face, exaggerated expression, performative pose,
crop top, short shorts, tight clothes, model pose, fashion runway
`.trim();

// Helper: Get today's date in Angélica timezone
function getTodayInAngelicaTZ(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: ANGELICA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

// Helper: HMAC SHA-256 signature
async function signPayload(payload: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Ensure Angélica influencer exists using the standard InfluencerOS pipeline
async function ensureAngelicaInfluencerExists(supabase: any): Promise<string> {
  console.log('[Angélica] Checking if Angélica exists...');
  
  // Check if already registered in system identity
  const { data: identity, error: identityError } = await supabase
    .from('angelica_system_identity')
    .select('influencer_id')
    .eq('handle', ANGELICA_HANDLE)
    .maybeSingle();
  
  if (identityError) {
    console.error('[Angélica] Error checking identity:', identityError);
    throw new Error(`Failed to check Angélica identity: ${identityError.message}`);
  }
  
  if (identity?.influencer_id) {
    console.log('[Angélica] Found existing Angélica:', identity.influencer_id);
    return identity.influencer_id;
  }
  
  console.log('[Angélica] Angélica not found, creating via standard pipeline...');
  
  // Step 1: Create influencer record (same as standard creation)
  const { data: influencer, error: createError } = await supabase
    .from('influencers')
    .insert({
      name: ANGELICA_NAME,
      handle: ANGELICA_HANDLE,
      niche: ANGELICA_NICHE,
      language: ANGELICA_LANGUAGE,
      timezone: ANGELICA_TZ,
      status: 'Active',
      posting_frequency: 'Daily',
      risk_level: 'Low',
      gender: 'female',
      posting_window_start: '08:00',
      posting_window_end: '21:00',
      notes: 'Influenciadora Virtual Angélica - Integração ORA'
    })
    .select('id')
    .single();
  
  if (createError) {
    console.error('[Angélica] Error creating influencer:', createError);
    throw new Error(`Failed to create Angélica influencer: ${createError.message}`);
  }
  
  const influencerId = influencer.id;
  console.log('[Angélica] Created influencer:', influencerId);
  
  // Step 2: Create persona (same structure as generate-persona)
  const { error: personaError } = await supabase
    .from('personas')
    .insert({
      influencer_id: influencerId,
      bio: ANGELICA_PERSONA.bio,
      voice_style: ANGELICA_PERSONA.voice_style,
      content_pillars: JSON.parse(ANGELICA_PERSONA.content_pillars),
      do_list: ANGELICA_PERSONA.do_list,
      dont_list: ANGELICA_PERSONA.dont_list,
      forbidden_topics: ANGELICA_PERSONA.forbidden_topics,
      hashtag_rules: ANGELICA_PERSONA.hashtag_rules,
      cta_style: ANGELICA_PERSONA.cta_style,
      visual_guidelines: ANGELICA_PERSONA.visual_guidelines,
      personality: ANGELICA_PERSONA.personality,
      interaction_level: ANGELICA_PERSONA.interaction_level,
      growth_strategy: ANGELICA_PERSONA.growth_strategy,
      language: ANGELICA_LANGUAGE,
      persona_core_locked: true,
      persona_core_locked_at: new Date().toISOString()
    });
  
  if (personaError) {
    console.error('[Angélica] Error creating persona:', personaError);
  }
  
  // Step 3: Create safety rules (same as standard creation)
  const { error: safetyError } = await supabase
    .from('safety_rules')
    .insert({
      influencer_id: influencerId,
      max_posts_per_day: 3,
      max_replies_per_day: 50,
      reply_delay_min_seconds: 60,
      reply_delay_max_seconds: 300,
      cooldown_on_spike: true,
      spike_threshold_percent: 200
    });
  
  if (safetyError) {
    console.error('[Angélica] Error creating safety rules:', safetyError);
  }
  
  // Step 4: Create content decision rules
  const { error: rulesError } = await supabase
    .from('content_decision_rules')
    .insert({
      influencer_id: influencerId,
      feed_posts_per_week: 5,
      stories_per_day: 2,
      reels_per_week: 2,
      feed_objective: 'Textos profundos e acolhedores que convidam à reflexão e ao diálogo. Sempre terminar com convite para conversar.',
      story_objective: 'Mensagens curtas de acolhimento e presença. Perguntas simples que conectam.',
      reel_objective: 'Reflexões em formato visual, sempre com convite para conversar.',
      is_active: true
    });
  
  if (rulesError) {
    console.error('[Angélica] Error creating content rules:', rulesError);
  }
  
  // Step 5: Register in angelica_system_identity
  const { error: registerError } = await supabase
    .from('angelica_system_identity')
    .insert({
      influencer_id: influencerId,
      handle: ANGELICA_HANDLE
    });
  
  if (registerError) {
    console.error('[Angélica] Error registering identity:', registerError);
    throw new Error(`Failed to register Angélica identity: ${registerError.message}`);
  }
  
  // Step 6: Trigger profile photo generation (reusing existing pipeline)
  try {
    const photoResponse = await fetch(`${SUPABASE_URL}/functions/v1/generate-profile-photo`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      },
      body: JSON.stringify({ influencer_id: influencerId })
    });
    
    if (photoResponse.ok) {
      console.log('[Angélica] Profile photo generation triggered');
    }
  } catch (photoError) {
    console.warn('[Angélica] Could not trigger profile photo generation:', photoError);
  }
  
  // Log creation
  await supabase.from('activity_logs').insert({
    influencer_id: influencerId,
    event_type: 'PersonaGenerated',
    message: `Angélica created via ORA integration seed`
  });
  
  console.log('[Angélica] Successfully created Angélica:', influencerId);
  return influencerId;
}

// Similarity check function for Angélica images
async function scoreFaceSimilarity(
  anchorImageUrl: string,
  generatedImageUrl: string
): Promise<{ score: number; analysis: string }> {
  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: anchorImageUrl } },
              { type: 'image_url', image_url: { url: generatedImageUrl } },
              {
                type: 'text',
                text: `Compare these two images and determine if they show the SAME PERSON.
Analyze: face shape, eye color/shape, nose, lips, skin tone, age, overall features.
Respond ONLY with JSON: {"score": 0.XX, "same_person": true/false, "analysis": "brief explanation"}
Score: 0.95-1.00 = definitely same person, 0.85-0.94 = very likely same, 0.70-0.84 = possibly same, <0.70 = different person`
              }
            ]
          }
        ],
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[Angélica] Similarity API error:', response.status);
      return { score: 0.5, analysis: 'API error' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    try {
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleanContent);
      const score = typeof result.score === 'number' ? result.score : 0.5;
      console.log(`[Angélica] Similarity score: ${score.toFixed(2)}, Same person: ${result.same_person}`);
      return { score, analysis: result.analysis || 'No analysis' };
    } catch {
      console.error('[Angélica] Failed to parse similarity response:', content);
      return { score: 0.5, analysis: 'Parse error' };
    }
  } catch (error) {
    console.error('[Angélica] Similarity error:', error);
    return { score: 0.5, analysis: 'Error during analysis' };
  }
}

const SIMILARITY_THRESHOLD = 0.92;
const MAX_IMAGE_ATTEMPTS = 3;

// Generate ORA-specific content using AI - now derives from Instagram content
async function generateORAContent(supabase: any, influencerId: string, dateStr: string): Promise<{
  theme: string;
  ora_banner_copy: string;
  cta_text: string;
  notification_base_copy: string;
  ora_banner_image_url: string | null;
  similarity_score: number | null;
}> {
  console.log('[Angélica] Generating ORA content (derived from Instagram content)...');
  
  // ============================================================
  // STEP 0: Fetch recent themes to avoid repetition
  // ============================================================
  const { data: recentOutbox } = await supabase
    .from('angelica_daily_outbox')
    .select('date, payload')
    .order('date', { ascending: false })
    .limit(THEME_MEMORY_WINDOW);
  
  const recentThemes = (recentOutbox || [])
    .map((entry: any) => entry.payload?.theme)
    .filter(Boolean);
  
  console.log(`[Angélica] Recent themes to avoid: ${recentThemes.join(', ')}`);
  
  // Get influencer with anchor images for reference
  const { data: influencer } = await supabase
    .from('influencers')
    .select('anchor_images, identity_reference_url')
    .eq('id', influencerId)
    .single();
  
  // Get the best anchor for reference (closeup preferred)
  type AnchorImage = { type: string; url: string; similarity_score?: number };
  const anchorImages = (influencer?.anchor_images as AnchorImage[]) || [];
  const closeupAnchor = anchorImages.find(a => a.type === 'closeup');
  const anchorReferenceUrl = closeupAnchor?.url || influencer?.identity_reference_url || null;
  
  console.log(`[Angélica] Using anchor reference: ${anchorReferenceUrl ? 'YES' : 'NO'}`);
  
  // ============================================================
  // STEP 1: Try to find today's Instagram FeedPost content
  // ============================================================
  const { data: instagramContent } = await supabase
    .from('content_items')
    .select('id, topic, caption_v1, caption_v2, media_prompt, visual_asset_url, visual_status')
    .eq('influencer_id', influencerId)
    .eq('day_key', dateStr)
    .eq('type', 'FeedPost')
    .neq('status', 'Failed')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  
  const hasInstagramContent = instagramContent && instagramContent.visual_asset_url && instagramContent.visual_status === 'VisualGenerated';
  console.log(`[Angélica] Instagram content found: ${hasInstagramContent ? 'YES' : 'NO'}`, hasInstagramContent ? { topic: instagramContent.topic, hasImage: !!instagramContent.visual_asset_url } : {});
  
  // Get persona for context
  const { data: persona } = await supabase
    .from('personas')
    .select('*')
    .eq('influencer_id', influencerId)
    .single();
  
  // ============================================================
  // STEP 2: Generate ORA text content (derived from Instagram if available)
  // ============================================================
  
  // Build anti-repetition constraints based on memory
  const forbiddenMetaphorsStr = ANGELICA_FORBIDDEN_METAPHORS.join(', ');
  const forbiddenPatternsStr = ANGELICA_FORBIDDEN_PATTERNS.join(' | ');
  const recentThemesStr = recentThemes.length > 0 
    ? `\n\n⚠️ TEMAS RECENTES A EVITAR (usados nos últimos ${THEME_MEMORY_WINDOW} dias):\n${recentThemes.map((t: string) => `- "${t}"`).join('\n')}\n\nVocê DEVE escolher um tema COMPLETAMENTE DIFERENTE desses.`
    : '';
  
  const systemPrompt = `Você é a Angélica, uma conselheira digital.

ESSÊNCIA:
${ANGELICA_PERSONA.essence}

NÚCLEO EMOCIONAL:
${ANGELICA_PERSONA.emotional_core}

BASE FILOSÓFICA:
${ANGELICA_PERSONA.philosophical_base}

COMO VOCÊ FALA:
${ANGELICA_PERSONA.voice_style}

O QUE VOCÊ SEMPRE FAZ:
${ANGELICA_PERSONA.do_list}

O QUE VOCÊ NUNCA FAZ:
${ANGELICA_PERSONA.dont_list}

CONVITES À CONVERSA (use como inspiração):
${ANGELICA_PERSONA.conversation_invites.join(' | ')}

${buildAngelicaOverridePrompt()}

═══════════════════════════════════════
PROIBIÇÕES ABSOLUTAS DE METÁFORAS E PALAVRAS
═══════════════════════════════════════

Você NÃO PODE usar as seguintes metáforas/palavras de forma alguma:
${forbiddenMetaphorsStr}

Você NÃO PODE usar estes padrões de frase:
${forbiddenPatternsStr}

Cada mensagem DEVE ser ÚNICA, profunda e humana.
${recentThemesStr}`;

  // Build user prompt based on whether we have Instagram content
  let userPrompt: string;
  if (hasInstagramContent) {
    userPrompt = `ADAPTE o conteúdo abaixo do Instagram para a plataforma ORA (um app de conversas e acolhimento).

CONTEÚDO ORIGINAL DO INSTAGRAM:
- Tema: ${instagramContent.topic || 'não definido'}
- Legenda: ${instagramContent.caption_v1 || instagramContent.caption_v2 || 'não disponível'}

Retorne EXATAMENTE neste formato JSON:
{
  "theme": "o mesmo tema do Instagram ou adaptação - MAS NUNCA repita temas recentes!",
  "ora_banner_copy": "frase curta e profunda derivada do tema original (máx 80 caracteres)",
  "cta_text": "uma PERGUNTA acolhedora relacionada ao tema (máx 50 caracteres)",
  "notification_base_copy": "mensagem base para notificação, NEUTRA quanto a gênero (máx 100 caracteres)"
}

REGRAS OBRIGATÓRIAS:
- MANTENHA o tema e a essência do conteúdo original do Instagram
- Adapte a linguagem para ser mais íntima e direta (ORA é uma conversa 1:1)
- O banner copy deve ser profundo, sereno e universal

⚠️ CTA OBRIGATORIAMENTE COMO PERGUNTA:
O cta_text DEVE SER UMA PERGUNTA humana e acolhedora relacionada ao tema.
Exemplos de formato:
- "Como você está se sentindo agora?"
- "O que te trouxe aqui hoje?"
- "Quer conversar sobre isso?"
- "Posso te ouvir um pouco?"
- "O que você precisa nesse momento?"
NUNCA use CTA genérico como "Estou aqui pra você" ou "Fale comigo".
O CTA deve parecer uma pergunta de amiga que se importa.

- PROIBIDO: "vamos juntas", "juntas iremos", "nós vamos", "todos nós"
- PROIBIDO: marcar gênero no texto público
- PROIBIDO METÁFORAS: ${forbiddenMetaphorsStr}
- PROIBIDO PADRÕES: ${forbiddenPatternsStr}
- Use emojis com moderação (máx 1-2: ✨ ou 💫)`;
  } else {
    userPrompt = `Gere conteúdo para o dia de hoje para a plataforma ORA (um app de conversas e acolhimento).

Retorne EXATAMENTE neste formato JSON:
{
  "theme": "tema do dia em 2-3 palavras - DEVE SER ÚNICO, nunca repita temas recentes!",
  "ora_banner_copy": "frase curta e profunda para o banner (máx 80 caracteres)",
  "cta_text": "uma PERGUNTA acolhedora relacionada ao tema (máx 50 caracteres)",
  "notification_base_copy": "mensagem base para notificação push, NEUTRA quanto a gênero (máx 100 caracteres)"
}

⚠️ EIXOS TEMÁTICOS SUGERIDOS (escolha um DIFERENTE dos recentes):
- Silêncio interior
- Respiro consciente
- Escolha presente
- Coragem de ser
- Vulnerabilidade como força
- Soltar o controle
- Gratidão pelo agora
- Acolher a incerteza
- Permissão para sentir
- Leveza do momento
- Encontro consigo
- Paz com o imperfeito

⚠️ CTA OBRIGATORIAMENTE COMO PERGUNTA:
O cta_text DEVE SER UMA PERGUNTA humana e acolhedora relacionada ao tema do dia.
Exemplos de formato:
- Tema "Silêncio interior" → "Como você está se sentindo agora?"
- Tema "Coragem de ser" → "O que te pesa hoje?"
- Tema "Vulnerabilidade" → "Quer dividir isso comigo?"
- Tema "Acolher incerteza" → "O que está te deixando inquieto?"
- Tema "Permissão para sentir" → "O que você está sentindo agora?"
NUNCA use CTA genérico como "Estou aqui pra você" ou "Fale comigo".
O CTA deve parecer uma pergunta de amiga que se importa de verdade.

REGRAS OBRIGATÓRIAS:
- O banner copy deve ser profundo, sereno e universal - convide à reflexão, não imponha ação
- A notificação é uma BASE NEUTRA (a ORA personalizará por gênero se necessário)
- Termine a notificação com um convite sutil para continuar a conversa
- PROIBIDO: "vamos juntas", "juntas iremos", "nós vamos", "todos nós", qualquer linguagem de coletivo
- PROIBIDO: marcar gênero no texto público
- PROIBIDO: clichês motivacionais, frases prontas, exageros
- PROIBIDO: prometer cura, solução mágica ou resultados garantidos
- PROIBIDO METÁFORAS: ${forbiddenMetaphorsStr}
- PROIBIDO PADRÕES: ${forbiddenPatternsStr}
- Use emojis com moderação (máx 1-2: ✨ ou 💫)
- Tom: sereno, presente, acolhedor - como uma conselheira que está ali`;
  }

  const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LOVABLE_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7
    })
  });

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    console.error('[Angélica] AI generation failed:', errorText);
    throw new Error(`AI generation failed: ${aiResponse.status}`);
  }

  const aiData = await aiResponse.json();
  let contentText = aiData.choices?.[0]?.message?.content || '';
  
  // Clean up JSON
  contentText = contentText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  
  let content;
  try {
    content = JSON.parse(contentText);
  } catch (e) {
    console.error('[Angélica] Failed to parse AI response:', contentText);
    // Fallback content - use Instagram topic if available
    content = {
      theme: instagramContent?.topic || 'Presença Interior',
      ora_banner_copy: 'Às vezes, a resposta vem quando você para de procurar. ✨',
      cta_text: 'Como você está se sentindo agora?',
      notification_base_copy: 'O que você está sentindo hoje? Estou aqui pra ouvir.'
    };
  }

  // ============================================================
  // STEP 3: Generate/Adapt banner image for ORA
  // If we have Instagram content with image → adapt it
  // Otherwise → generate new image from scratch
  // ============================================================
  let bannerImageUrl: string | null = null;
  let bannerSimilarityScore: number | null = null;
  
  try {
    if (hasInstagramContent && instagramContent.visual_asset_url) {
      // ============================================================
      // OPTION A: Adapt Instagram image to ORA format (3:2 landscape)
      // ============================================================
      console.log('[Angélica] Adapting Instagram image for ORA format...');
      
      const adaptPrompt = `
ADAPT this Instagram image for ORA banner format (landscape 3:2 aspect ratio).

CRITICAL REQUIREMENTS:
1. Keep the EXACT SAME PERSON - do not change their face, features, or identity
2. Keep the same outfit and general scene/mood
3. Reframe/recompose for landscape 3:2 format (wider than tall)
4. Ensure the FULL HEAD is visible with generous headroom (20%+ space above hair)
5. NO text, watermarks, or UI elements
6. Maintain the same visual quality and lighting

FRAMING RULES:
- BUST SHOT or HEADSHOT - show from chest/shoulders up
- Place eyes in upper third with substantial space above head
- Never crop the top of the head or hair
- Camera slightly below eye level if possible

FORBIDDEN:
${ORA_VISUAL_NEGATIVE_PROMPT}

The result should look like the same photo session, just reframed for landscape format.
`.trim();

      const adaptResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-pro-image-preview',
          messages: [{
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: instagramContent.visual_asset_url } },
              { type: 'text', text: adaptPrompt }
            ]
          }],
          modalities: ['image', 'text'],
          image_generation_config: {
            aspect_ratio: '3:2' // ORA landscape format
          }
        }),
      });

      if (adaptResponse.ok) {
        const adaptData = await adaptResponse.json();
        const base64Image = adaptData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        
        if (base64Image) {
          console.log('[Angélica] Instagram image adapted, checking validity...');
          
          const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
          
          // Validate base64 data is not empty or too small (minimum ~1KB for a valid image)
          if (!base64Data || base64Data.length < 1000) {
            console.error('[Angélica] Adapted image base64 is empty or too small:', base64Data?.length || 0);
          } else {
            const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
            
            // Validate buffer has valid PNG signature (first 8 bytes) or is at least 5KB
            const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
            const isPng = pngSignature.every((byte, i) => imageBuffer[i] === byte);
            
            if (!isPng && imageBuffer.length < 5000) {
              console.error('[Angélica] Adapted image buffer seems invalid:', imageBuffer.length, 'bytes, first 8 bytes:', Array.from(imageBuffer.slice(0, 8)));
            } else {
              console.log('[Angélica] Valid image buffer:', imageBuffer.length, 'bytes');
              
              const fileName = `angelica-ora/${dateStr}-adapted-${Date.now()}.png`;
              
              const { error: uploadError } = await supabase.storage
                .from('visual-assets')
                .upload(fileName, imageBuffer, {
                  contentType: 'image/png',
                  upsert: true
                });

              if (!uploadError) {
                const { data: publicUrlData } = supabase.storage
                  .from('visual-assets')
                  .getPublicUrl(fileName);

                const candidateUrl = publicUrlData.publicUrl;
                
                // Validate similarity against original Instagram image
                const { score, analysis } = await scoreFaceSimilarity(instagramContent.visual_asset_url, candidateUrl);
                
                if (score >= SIMILARITY_THRESHOLD) {
                  console.log(`[Angélica] ✓ Adapted image ACCEPTED (similarity: ${score.toFixed(2)} >= ${SIMILARITY_THRESHOLD})`);
                  bannerImageUrl = candidateUrl;
                  bannerSimilarityScore = score;
                } else {
                  console.log(`[Angélica] ✗ Adapted image REJECTED (similarity: ${score.toFixed(2)} < ${SIMILARITY_THRESHOLD}): ${analysis}`);
                  await supabase.storage.from('visual-assets').remove([fileName]);
                }
              } else {
                console.error('[Angélica] Upload error:', uploadError.message);
              }
            }
          }
        } else {
          console.warn('[Angélica] No base64 image received from adapt response');
        }
      } else {
        console.error('[Angélica] Adapt image failed:', adaptResponse.status);
      }
      
      // If adaptation failed, fall back to original Instagram image (even if wrong aspect ratio)
      if (!bannerImageUrl) {
        console.log('[Angélica] Adaptation failed, using original Instagram image as fallback');
        bannerImageUrl = instagramContent.visual_asset_url;
        bannerSimilarityScore = 1.0; // Same image = 100% match
      }
      
    } else {
      // ============================================================
      // OPTION B: Generate new image from scratch (no Instagram content)
      // ============================================================
      console.log('[Angélica] No Instagram content, generating banner image from scratch...');
      
      const imagePrompt = `
!!! ABSOLUTE RULE - ZERO TEXT !!!
DO NOT include ANY text, letters, words, numbers, labels, captions, titles, watermarks, or typography in this image.
The image must be PURELY VISUAL with no readable content whatsoever.

CRITICAL: This must show the EXACT SAME PERSON as the reference image. Match their face, features, and identity PRECISELY.

${ORA_VISUAL_PROMPT_BASE}

ABSOLUTELY FORBIDDEN (do NOT include):
${ORA_VISUAL_NEGATIVE_PROMPT}

High quality, photorealistic, premium aesthetic.
NEVER mimic Instagram interface elements. Generate the CONTENT image only.
`.trim();

      let acceptedImageUrl: string | null = null;
      let acceptedSimilarityScore: number | null = null;
      let attempts = 0;
      
      while (attempts < MAX_IMAGE_ATTEMPTS && !acceptedImageUrl) {
        attempts++;
        console.log(`[Angélica] Image generation attempt ${attempts}/${MAX_IMAGE_ATTEMPTS}`);
        
        const messageContent: any[] = [];
        
        if (anchorReferenceUrl) {
          messageContent.push({
            type: 'image_url',
            image_url: { url: anchorReferenceUrl }
          });
          messageContent.push({
            type: 'text',
            text: `REFERENCE IMAGE: This is the person who MUST appear in the generated image. Generate a new image of this EXACT same person following the prompt below.\n\n${imagePrompt}`
          });
        } else {
          messageContent.push({
            type: 'text',
            text: imagePrompt
          });
        }
        
        const imageResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3-pro-image-preview',
            messages: [{ role: 'user', content: messageContent }],
            modalities: ['image', 'text'],
            image_generation_config: {
              aspect_ratio: '3:2' // ORA landscape format
            }
          }),
        });

        if (!imageResponse.ok) {
          const errorText = await imageResponse.text();
          console.error('[Angélica] Image AI error:', imageResponse.status, errorText);
          continue;
        }

        const imageData = await imageResponse.json();
        const base64Image = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

        if (base64Image) {
          console.log('[Angélica] Image generated, validating before upload...');
          
          const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
          
          // Validate base64 data is not empty or too small (minimum ~1KB for a valid image)
          if (!base64Data || base64Data.length < 1000) {
            console.error('[Angélica] Generated image base64 is empty or too small:', base64Data?.length || 0);
            continue;
          }
          
          const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
          
          // Validate buffer has valid PNG signature or is large enough
          const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
          const isPng = pngSignature.every((byte, i) => imageBuffer[i] === byte);
          
          if (!isPng && imageBuffer.length < 5000) {
            console.error('[Angélica] Generated image buffer seems invalid:', imageBuffer.length, 'bytes');
            continue;
          }
          
          console.log('[Angélica] Valid image buffer:', imageBuffer.length, 'bytes');
          
          const fileName = `angelica-ora/${dateStr}-banner-attempt-${attempts}-${Date.now()}.png`;
          
          const { error: uploadError } = await supabase.storage
            .from('visual-assets')
            .upload(fileName, imageBuffer, {
              contentType: 'image/png',
              upsert: true
            });

          if (uploadError) {
            console.error('[Angélica] Upload error:', uploadError.message);
            continue;
          }

          const { data: publicUrlData } = supabase.storage
            .from('visual-assets')
            .getPublicUrl(fileName);

          const candidateUrl = publicUrlData.publicUrl;
          
          if (anchorReferenceUrl) {
            const { score, analysis } = await scoreFaceSimilarity(anchorReferenceUrl, candidateUrl);
            
            if (score >= SIMILARITY_THRESHOLD) {
              console.log(`[Angélica] ✓ Image ACCEPTED (similarity: ${score.toFixed(2)} >= ${SIMILARITY_THRESHOLD})`);
              acceptedImageUrl = candidateUrl;
              acceptedSimilarityScore = score;
            } else {
              console.log(`[Angélica] ✗ Image REJECTED (similarity: ${score.toFixed(2)} < ${SIMILARITY_THRESHOLD}): ${analysis}`);
              await supabase.storage.from('visual-assets').remove([fileName]);
            }
          } else {
            console.log('[Angélica] No anchor reference, accepting image without similarity check');
            acceptedImageUrl = candidateUrl;
            acceptedSimilarityScore = null;
          }
        } else {
          console.warn('[Angélica] No image in AI response');
        }
        
        if (!acceptedImageUrl && attempts < MAX_IMAGE_ATTEMPTS) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      if (acceptedImageUrl) {
        bannerImageUrl = acceptedImageUrl;
        bannerSimilarityScore = acceptedSimilarityScore;
        console.log('[Angélica] Banner image accepted:', bannerImageUrl, 'Score:', bannerSimilarityScore);
      } else {
        console.warn(`[Angélica] Failed to generate acceptable image after ${MAX_IMAGE_ATTEMPTS} attempts`);
      }
    }
  } catch (imgError) {
    console.warn('[Angélica] Image generation/adaptation failed, continuing without image:', imgError);
  }

  // Fallback: use closeup anchor if no new image was accepted
  if (!bannerImageUrl && anchorReferenceUrl) {
    bannerImageUrl = anchorReferenceUrl;
    bannerSimilarityScore = 1.0; // Anchor is 100% match
    console.log('[Angélica] Using anchor image as fallback:', bannerImageUrl);
  }

  console.log('[Angélica] Generated content:', { theme: content.theme, hasImage: !!bannerImageUrl });

  return {
    theme: content.theme,
    ora_banner_copy: content.ora_banner_copy,
    cta_text: content.cta_text,
    notification_base_copy: content.notification_base_copy,
    ora_banner_image_url: bannerImageUrl,
    similarity_score: bannerSimilarityScore
  };
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('[Angélica] Daily job started');
    
    // Parse request body to check for force flag
    let forceRegenerate = false;
    let triggeredBy = 'cron';
    try {
      const body = await req.json();
      forceRegenerate = body?.force === true;
      triggeredBy = body?.triggered_by || 'cron';
    } catch {
      // No body or invalid JSON, use defaults
    }
    
    console.log(`[Angélica] Triggered by: ${triggeredBy}, Force: ${forceRegenerate}`);
    
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Step 1: Calculate today's date in Angélica timezone
    const todayDate = getTodayInAngelicaTZ();
    console.log('[Angélica] Today date:', todayDate);
    
    // Step 2: Check if already sent today (skip if force=true)
    const { data: existingEntry } = await supabase
      .from('angelica_daily_outbox')
      .select('id, status')
      .eq('date', todayDate)
      .maybeSingle();
    
    if (existingEntry?.status === 'sent' && !forceRegenerate) {
      console.log('[Angélica] Already sent for today');
      return new Response(
        JSON.stringify({ status: 'already_done', date: todayDate }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // If forcing, delete existing entry to create fresh
    if (existingEntry && forceRegenerate) {
      console.log('[Angélica] Force regenerate - deleting existing entry');
      await supabase
        .from('angelica_daily_outbox')
        .delete()
        .eq('id', existingEntry.id);
    }
    
    // Step 3: Ensure Angélica exists
    const influencerId = await ensureAngelicaInfluencerExists(supabase);
    
    // Step 4-5: Generate ORA content
    const content = await generateORAContent(supabase, influencerId, todayDate);
    
    // Step 6: Build payload
    const payload = {
      date: todayDate,
      theme: content.theme,
      ora_banner_image_url: content.ora_banner_image_url,
      ora_banner_copy: content.ora_banner_copy,
      cta_text: content.cta_text,
      notification_base_copy: content.notification_base_copy,
      deep_link: '/angelica',
      similarity_score: content.similarity_score
    };
    
    console.log('[Angélica] Payload built:', JSON.stringify(payload));
    
    // Step 7: Save to outbox as pending
    let outboxId: string;
    
    // Re-check for existing entry (in case we didn't delete it)
    const { data: currentEntry } = await supabase
      .from('angelica_daily_outbox')
      .select('id')
      .eq('date', todayDate)
      .maybeSingle();
    
    if (currentEntry) {
      // Update existing failed/pending entry
      const { data: updated, error: updateError } = await supabase
        .from('angelica_daily_outbox')
        .update({
          payload,
          status: 'pending',
          last_error: null
        })
        .eq('id', currentEntry.id)
        .select('id')
        .single();
      
      if (updateError) throw updateError;
      outboxId = updated.id;
    } else {
      // Create new entry
      const { data: inserted, error: insertError } = await supabase
        .from('angelica_daily_outbox')
        .insert({
          date: todayDate,
          payload,
          status: 'pending'
        })
        .select('id')
        .single();
      
      if (insertError) throw insertError;
      outboxId = inserted.id;
    }
    
    console.log('[Angélica] Saved to outbox:', outboxId);
    
    // Step 8: Sign and send to ORA
    const timestamp = new Date().toISOString();
    const bodyString = JSON.stringify(payload);
    const signature = await signPayload(bodyString, ORA_ANGELICA_SECRET);
    
    console.log('[Angélica] Sending to ORA endpoint...');
    
    const oraResponse = await fetch(ORA_ANGELICA_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timestamp': timestamp,
        'X-Signature': signature
      },
      body: bodyString
    });
    
    const oraResponseText = await oraResponse.text();
    console.log('[Angélica] ORA response:', oraResponse.status, oraResponseText);
    
    // Step 9-10: Update outbox status
    if (oraResponse.ok || oraResponseText.includes('already_done')) {
      await supabase
        .from('angelica_daily_outbox')
        .update({ status: 'sent' })
        .eq('id', outboxId);
      
      // Log success
      await supabase.from('activity_logs').insert({
        influencer_id: influencerId,
        event_type: 'Published',
        message: `Angélica daily content sent to ORA for ${todayDate}`,
        payload: { ora_response: oraResponseText.substring(0, 500) }
      });
      
      return new Response(
        JSON.stringify({ 
          status: 'sent', 
          date: todayDate, 
          payload 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      const errorMsg = `ORA API error: ${oraResponse.status} - ${oraResponseText}`;
      
      await supabase
        .from('angelica_daily_outbox')
        .update({ 
          status: 'failed',
          last_error: errorMsg
        })
        .eq('id', outboxId);
      
      // Log failure
      await supabase.from('activity_logs').insert({
        influencer_id: influencerId,
        event_type: 'Error',
        message: `Angélica ORA send failed: ${errorMsg}`
      });
      
      return new Response(
        JSON.stringify({ 
          status: 'failed', 
          error: errorMsg,
          date: todayDate 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
  } catch (error) {
    console.error('[Angélica] Fatal error:', error);
    
    return new Response(
      JSON.stringify({ 
        status: 'error', 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
