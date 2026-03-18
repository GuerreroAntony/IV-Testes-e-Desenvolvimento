/**
 * GLOBAL CONTENT GENERATION RULES
 * 
 * These rules apply to ALL influencers and campaigns.
 * They ensure varied, non-repetitive, human-like content.
 * 
 * Influencer-specific overrides can be applied on top of these rules.
 */

// ========== VISUAL VARIATION SYSTEM ==========

// Memory window: how many recent items to check for repetition
export const VISUAL_MEMORY_WINDOW = 3;
export const TEXT_MEMORY_WINDOW = 5;

// Elements that must NEVER repeat consecutively
export const VISUAL_ELEMENTS = {
  framings: ['close', 'meio_corpo', 'ambiente', 'plano_aberto'],
  angles: ['frontal', 'tres_quartos_esquerda', 'tres_quartos_direita', 'leve_cima', 'leve_baixo'],
  settings: ['interno', 'externo', 'neutro', 'contextual'],
  lighting: ['natural', 'suave', 'dramatica', 'golden_hour', 'ambiente'],
  poses: ['ativa', 'contemplativa', 'espontanea', 'relaxada', 'em_movimento'],
  expressions: ['sorriso_genuino', 'reflexiva', 'serena', 'alegre', 'acolhedora', 'pensativa', 'confiante']
};

// Text structures that should vary
export const TEXT_STRUCTURES = {
  openings: ['pergunta', 'afirmacao', 'reflexao', 'convite', 'observacao', 'historia'],
  closings: ['cta_direto', 'pergunta_engajamento', 'reflexao_final', 'convite_suave', 'frase_impacto'],
  tones: ['acolhedor', 'inspirador', 'reflexivo', 'energico', 'sereno', 'divertido', 'confiante']
};

// Thematic axes for content diversity
export const THEMATIC_AXES = [
  'presença', 'silêncio', 'escolha', 'limite', 'descanso',
  'coragem', 'clareza', 'escuta', 'tempo', 'desapego',
  'intenção', 'simplicidade', 'acolhimento', 'pausa', 'respiração',
  'leveza', 'aceitação', 'gratidão', 'vulnerabilidade', 'força',
  'autenticidade', 'crescimento', 'conexão', 'equilíbrio', 'propósito'
];

// ========== GLOBAL PROHIBITIONS ==========

export const GLOBAL_VISUAL_PROHIBITIONS = `
REGRAS VISUAIS GLOBAIS (OBRIGATÓRIAS):

1. PROIBIÇÕES ABSOLUTAS:
   - NUNCA incluir texto, letras, palavras ou números na imagem
   - NUNCA imitar UI de redes sociais (barras de story, avatares, contadores)
   - NUNCA gerar imagem que pareça screenshot ou mockup
   - OLHOS naturalmente abertos e relaxados - nunca fechados, semicerrados ou arregalados

2. ANTI-REPETIÇÃO CONSECUTIVA:
   - NÃO repetir o mesmo enquadramento do conteúdo anterior
   - NÃO repetir o mesmo ângulo de câmera
   - NÃO repetir o mesmo tipo de cenário (interno/externo)
   - NÃO repetir a mesma pose ou expressão facial
   - NÃO repetir o mesmo estilo de iluminação

3. VARIAÇÃO OBRIGATÓRIA:
   - Alternar entre close, medium shot e plano aberto
   - Alternar entre ambiente interno e externo
   - Alternar entre fundo neutro e contextual
   - Alternar entre postura ativa e contemplativa

4. QUALIDADE HUMANA:
   - A imagem DEVE parecer um momento REAL e ESPONTÂNEO
   - NUNCA parecer foto institucional, catálogo ou corporativa
   - Expressões naturais e autênticas
   - Iluminação que pareça natural
`;

export const GLOBAL_TEXT_PROHIBITIONS = `
REGRAS TEXTUAIS GLOBAIS (OBRIGATÓRIAS):

1. ANTI-REPETIÇÃO:
   - NÃO repetir a mesma estrutura de abertura dos últimos 3 textos
   - NÃO repetir o mesmo tipo de fechamento/CTA consecutivamente
   - NÃO repetir o mesmo tom emocional em conteúdos seguidos
   - Variar eixos temáticos a cada conteúdo

2. QUALIDADE HUMANA:
   - O texto DEVE soar como pessoa REAL, não como IA
   - Variar tamanho, ritmo e estrutura das frases
   - Evitar frases prontas ou clichês motivacionais genéricos
   - Cada texto deve parecer um novo momento de vida

3. ESTRUTURA:
   - Variar entre perguntas, afirmações, reflexões e convites
   - Misturar frases curtas e longas naturalmente
   - Usar pausas e ritmo que pareçam conversação real
`;

// ========== MEMORY-BASED CONSTRAINT BUILDER ==========

export interface ContentMemoryEntry {
  framing?: string;
  angle?: string;
  setting?: string;
  pose?: string;
  expression?: string;
  opening_type?: string;
  closing_type?: string;
  tone?: string;
  thematic_axis?: string;
}

export interface ContentConstraints {
  blockedFramings: string[];
  blockedAngles: string[];
  blockedSettings: string[];
  blockedPoses: string[];
  blockedExpressions: string[];
  blockedOpenings: string[];
  blockedClosings: string[];
  blockedTones: string[];
  blockedAxes: string[];
  constraintPrompt: string;
}

/**
 * Build constraints based on recent content memory
 * This prevents repetition by blocking recently used elements
 */
export function buildGlobalConstraints(memory: ContentMemoryEntry[]): ContentConstraints {
  const constraints: ContentConstraints = {
    blockedFramings: [],
    blockedAngles: [],
    blockedSettings: [],
    blockedPoses: [],
    blockedExpressions: [],
    blockedOpenings: [],
    blockedClosings: [],
    blockedTones: [],
    blockedAxes: [],
    constraintPrompt: ''
  };

  if (!memory || memory.length === 0) {
    return constraints;
  }

  // Block last item's visual elements (strict - no immediate repeat)
  const last = memory[0];
  if (last) {
    if (last.framing) constraints.blockedFramings.push(last.framing);
    if (last.angle) constraints.blockedAngles.push(last.angle);
    if (last.setting) constraints.blockedSettings.push(last.setting);
    if (last.pose) constraints.blockedPoses.push(last.pose);
    if (last.expression) constraints.blockedExpressions.push(last.expression);
    if (last.opening_type) constraints.blockedOpenings.push(last.opening_type);
    if (last.closing_type) constraints.blockedClosings.push(last.closing_type);
    if (last.tone) constraints.blockedTones.push(last.tone);
  }

  // Block repeated elements from last 2-3 items
  if (memory.length >= 2) {
    const second = memory[1];
    // If same element used twice, definitely block it
    if (last?.framing === second?.framing && last?.framing) {
      constraints.blockedFramings.push(last.framing);
    }
    if (last?.tone === second?.tone && last?.tone) {
      constraints.blockedTones.push(last.tone);
    }
    if (last?.opening_type === second?.opening_type && last?.opening_type) {
      constraints.blockedOpenings.push(last.opening_type);
    }
  }

  // Block recent thematic axes (last 3)
  memory.slice(0, 3).forEach(m => {
    if (m.thematic_axis && !constraints.blockedAxes.includes(m.thematic_axis)) {
      constraints.blockedAxes.push(m.thematic_axis);
    }
  });

  // Build constraint prompt
  const promptParts: string[] = [];

  if (constraints.blockedFramings.length > 0) {
    promptParts.push(`PROIBIDO enquadramento: ${constraints.blockedFramings.join(', ')}`);
  }
  if (constraints.blockedAngles.length > 0) {
    promptParts.push(`PROIBIDO ângulo: ${constraints.blockedAngles.join(', ')}`);
  }
  if (constraints.blockedSettings.length > 0) {
    promptParts.push(`PROIBIDO cenário: ${constraints.blockedSettings.join(', ')}`);
  }
  if (constraints.blockedPoses.length > 0) {
    promptParts.push(`PROIBIDO pose: ${constraints.blockedPoses.join(', ')}`);
  }
  if (constraints.blockedExpressions.length > 0) {
    promptParts.push(`PROIBIDO expressão: ${constraints.blockedExpressions.join(', ')}`);
  }
  if (constraints.blockedOpenings.length > 0) {
    promptParts.push(`PROIBIDO tipo de abertura: ${constraints.blockedOpenings.join(', ')}`);
  }
  if (constraints.blockedTones.length > 0) {
    promptParts.push(`PROIBIDO tom: ${constraints.blockedTones.join(', ')}`);
  }
  if (constraints.blockedAxes.length > 0) {
    promptParts.push(`PROIBIDO eixo temático: ${constraints.blockedAxes.join(', ')}`);
  }

  if (promptParts.length > 0) {
    constraints.constraintPrompt = `
═══════════════════════════════════════
REGRAS DE MEMÓRIA CRIATIVA (ANTI-REPETIÇÃO):
${promptParts.join('\n')}

OBRIGATÓRIO: Escolha elementos DIFERENTES dos listados acima.
Varie pose, ângulo, composição, emoção e estrutura narrativa.
═══════════════════════════════════════
`;
  }

  return constraints;
}

// ========== GLOBAL SYSTEM PROMPT BUILDER ==========

/**
 * Build the global content rules section for system prompts
 * This is applied to ALL influencers before any specific overrides
 */
export function buildGlobalContentRulesPrompt(constraints?: ContentConstraints): string {
  const constraintSection = constraints?.constraintPrompt || '';

  return `
${GLOBAL_VISUAL_PROHIBITIONS}

${GLOBAL_TEXT_PROHIBITIONS}

${constraintSection}
`;
}

// ========== VISUAL PROMPT ENHANCEMENT ==========

/**
 * Enhance a visual prompt with global anti-repetition rules
 * Applied to ALL visual generation, not just specific influencers
 */
export function enhanceVisualPromptGlobal(
  basePrompt: string,
  constraints?: ContentConstraints
): string {
  const prohibitions: string[] = [];

  if (constraints) {
    if (constraints.blockedFramings.length > 0) {
      prohibitions.push(`NOT ${constraints.blockedFramings.join('/')} framing`);
    }
    if (constraints.blockedAngles.length > 0) {
      prohibitions.push(`NOT ${constraints.blockedAngles.join('/')} angle`);
    }
    if (constraints.blockedSettings.length > 0) {
      prohibitions.push(`NOT ${constraints.blockedSettings.join('/')} setting`);
    }
    if (constraints.blockedExpressions.length > 0) {
      prohibitions.push(`NOT ${constraints.blockedExpressions.join('/')} expression`);
    }
  }

  const variationInstructions = `
GLOBAL VISUAL VARIATION RULES:
- Create an image that looks like a REAL, SPONTANEOUS moment
- Eyes must be NATURALLY relaxed and open - never closed, half-closed, or wide-open/startled
- Avoid institutional, catalog, or corporate look
- NO TEXT, LETTERS, OR NUMBERS in the image
- NO social media UI elements
${prohibitions.length > 0 ? `- FORBIDDEN: ${prohibitions.join('; ')}` : ''}
- Alternate between indoor/outdoor settings
- Alternate between neutral/contextual backgrounds
- Natural, human expression
`;

  return `${basePrompt}\n\n${variationInstructions}`;
}

// ========== CAMPAIGN CONTENT RULES ==========

/**
 * Additional rules for campaign content
 * Applied on top of global rules when content is campaign-related
 */
export const CAMPAIGN_CONTENT_RULES = `
REGRAS ADICIONAIS PARA CAMPANHAS:

1. BRAND INTEGRATION:
   - Produto/marca deve aparecer de forma natural e orgânica
   - Nunca parecer propaganda forçada
   - Manter a voz autêntica do influenciador

2. CONSISTÊNCIA VISUAL:
   - Manter identidade do influenciador mesmo em campanha
   - Produto em destaque mas não artificial
   - Contexto de uso real e natural

3. MENSAGEM:
   - Integrar key messages de forma natural
   - Respeitar tom e estilo do influenciador
   - CTA alinhado com objetivo da campanha
`;

/**
 * Build campaign-specific rules section
 */
export function buildCampaignRulesPrompt(
  brandName?: string,
  keyMessages?: string,
  targetAudience?: string
): string {
  if (!brandName) return '';

  return `
${CAMPAIGN_CONTENT_RULES}

CAMPANHA ATUAL:
- Marca: ${brandName}
${keyMessages ? `- Mensagens-chave: ${keyMessages}` : ''}
${targetAudience ? `- Público-alvo: ${targetAudience}` : ''}
`;
}

// ========== UTILITY: SELECT VARIED ELEMENT ==========

/**
 * Select a random element that's not in the blocked list
 */
export function selectVariedElement(options: string[], blocked: string[]): string {
  const available = options.filter(o => !blocked.includes(o));
  if (available.length === 0) {
    // If all blocked, just pick random
    return options[Math.floor(Math.random() * options.length)];
  }
  return available[Math.floor(Math.random() * available.length)];
}

/**
 * Select a random thematic axis that wasn't recently used
 */
export function selectVariedThematicAxis(blockedAxes: string[]): string {
  return selectVariedElement(THEMATIC_AXES, blockedAxes);
}
