/**
 * BUILD INFLUENCER CONTEXT
 * 
 * Assembles unified deep context from:
 * - influencer_persona_expanded (identity, lifestyle, routine, etc.)
 * - influencer_assets (products, restaurants, places, etc.)
 * - influencer_agent_memory (narrative continuity)
 * 
 * This is ADDITIVE context - it does NOT replace existing persona or content rules.
 * Used by: generate-content, simulate-influencer-decision, DM/WhatsApp agents.
 */

import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export interface InfluencerDeepContext {
  hasData: boolean;
  identidade: Record<string, any>;
  estilo_de_vida: Record<string, any>;
  rotina_semanal: Record<string, any>;
  relacoes: Record<string, any>;
  contexto_profissional: Record<string, any>;
  marcas_e_parcerias: Record<string, any>;
  lugares_frequentes: Record<string, any>;
  topicos_de_conteudo: Record<string, any>;
  assets_disponiveis: {
    produtos: any[];
    restaurantes: any[];
    lugares: any[];
    objetos: any[];
    cenarios: any[];
    videos: any[];
    campanhas: any[];
  };
  memoria_recente: Record<string, any>;
  regras_comerciais: {
    marcas_representadas: string[];
    marcas_proibidas: string[];
    categorias_sensiveis: string[];
    concorrentes_diretos: string[];
    collab_permitida: boolean;
    whitelist_collabs: string[];
  };
}

/**
 * Build unified deep context for an influencer.
 * Returns empty/default structure if no data exists (never throws).
 */
export async function buildInfluencerContext(
  supabase: SupabaseClient,
  influencerId: string
): Promise<InfluencerDeepContext> {
  const emptyContext: InfluencerDeepContext = {
    hasData: false,
    identidade: {},
    estilo_de_vida: {},
    rotina_semanal: {},
    relacoes: {},
    contexto_profissional: {},
    marcas_e_parcerias: {},
    lugares_frequentes: {},
    topicos_de_conteudo: {},
    assets_disponiveis: {
      produtos: [],
      restaurantes: [],
      lugares: [],
      objetos: [],
      cenarios: [],
      videos: [],
      campanhas: [],
    },
    memoria_recente: {},
    regras_comerciais: {
      marcas_representadas: [],
      marcas_proibidas: [],
      categorias_sensiveis: [],
      concorrentes_diretos: [],
      collab_permitida: true,
      whitelist_collabs: [],
    },
  };

  try {
    // Fetch all 3 sources in parallel
    const [personaRes, assetsRes, memoryRes] = await Promise.all([
      supabase
        .from("influencer_persona_expanded")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle(),
      supabase
        .from("influencer_assets")
        .select("id, name, category, brand, context_of_use, content_type, priority, active_campaign")
        .eq("influencer_id", influencerId)
        .order("priority", { ascending: false })
        .limit(50),
      supabase
        .from("influencer_agent_memory")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle(),
    ]);

    const persona = personaRes.data;
    const assets = assetsRes.data || [];
    const memory = memoryRes.data;

    // If no deep persona data exists at all, return empty
    if (!persona && assets.length === 0 && !memory) {
      return emptyContext;
    }

    // Build assets by category
    const assetsByCategory: Record<string, any[]> = {
      produtos: [],
      restaurantes: [],
      lugares: [],
      objetos: [],
      cenarios: [],
      videos: [],
      campanhas: [],
    };

    for (const asset of assets) {
      const cat = (asset.category || "objetos").toLowerCase();
      if (assetsByCategory[cat]) {
        assetsByCategory[cat].push({
          name: asset.name,
          brand: asset.brand,
          context: asset.context_of_use,
          content_type: asset.content_type,
          active_campaign: asset.active_campaign,
        });
      } else {
        // Unknown category goes to objetos
        assetsByCategory.objetos.push({
          name: asset.name,
          brand: asset.brand,
          context: asset.context_of_use,
          content_type: asset.content_type,
        });
      }
    }

    return {
      hasData: true,
      identidade: persona?.identidade || {},
      estilo_de_vida: persona?.estilo_de_vida || {},
      rotina_semanal: persona?.rotina_semanal || {},
      relacoes: persona?.relacoes || {},
      contexto_profissional: persona?.contexto_profissional || {},
      marcas_e_parcerias: persona?.marcas_e_parcerias || {},
      lugares_frequentes: persona?.lugares_frequentes || {},
      topicos_de_conteudo: persona?.topicos_de_conteudo || {},
      assets_disponiveis: assetsByCategory as any,
      memoria_recente: memory || {},
      regras_comerciais: {
        marcas_representadas: (persona?.marcas_representadas as string[]) || [],
        marcas_proibidas: (persona?.marcas_proibidas as string[]) || [],
        categorias_sensiveis: (persona?.categorias_sensiveis as string[]) || [],
        concorrentes_diretos: (persona?.concorrentes_diretos as string[]) || [],
        collab_permitida: persona?.collab_permitida ?? true,
        whitelist_collabs: (persona?.whitelist_collabs as string[]) || [],
      },
    };
  } catch (err) {
    console.error("[buildInfluencerContext] Error (non-fatal):", err);
    return emptyContext;
  }
}

/**
 * Build a prompt section from the deep context.
 * Returns empty string if no data exists.
 */
export function buildDeepContextPrompt(ctx: InfluencerDeepContext, language: string = "pt-BR"): string {
  if (!ctx.hasData) return "";

  const isPt = language === "pt-BR";
  const sections: string[] = [];

  // Identity
  const id = ctx.identidade;
  if (Object.keys(id).length > 0) {
    const items = Object.entries(id).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `IDENTIDADE PROFUNDA:\n${items}` : `DEEP IDENTITY:\n${items}`);
  }

  // Lifestyle
  const ls = ctx.estilo_de_vida;
  if (Object.keys(ls).length > 0) {
    const items = Object.entries(ls).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `ESTILO DE VIDA:\n${items}` : `LIFESTYLE:\n${items}`);
  }

  // Routine
  const rt = ctx.rotina_semanal;
  if (Object.keys(rt).length > 0) {
    const items = Object.entries(rt).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `ROTINA SEMANAL:\n${items}` : `WEEKLY ROUTINE:\n${items}`);
  }

  // Relationships
  const rel = ctx.relacoes;
  if (Object.keys(rel).length > 0) {
    const items = Object.entries(rel).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `RELACIONAMENTOS:\n${items}` : `RELATIONSHIPS:\n${items}`);
  }

  // Professional context
  const prof = ctx.contexto_profissional;
  if (Object.keys(prof).length > 0) {
    const items = Object.entries(prof).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `CONTEXTO PROFISSIONAL:\n${items}` : `PROFESSIONAL CONTEXT:\n${items}`);
  }

  // Content topics
  const topics = ctx.topicos_de_conteudo;
  if (Object.keys(topics).length > 0) {
    const items = Object.entries(topics).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `TEMAS DE CONTEÚDO:\n${items}` : `CONTENT TOPICS:\n${items}`);
  }

  // Available assets (summarized)
  const assetSections: string[] = [];
  for (const [cat, items] of Object.entries(ctx.assets_disponiveis)) {
    if (items.length > 0) {
      const list = items.slice(0, 5).map((a: any) => 
        `  - ${a.name}${a.brand ? ` (${a.brand})` : ''}${a.context ? ` → ${a.context}` : ''}`
      ).join("\n");
      assetSections.push(`${cat}: \n${list}`);
    }
  }
  if (assetSections.length > 0) {
    sections.push(isPt 
      ? `ASSETS DISPONÍVEIS:\n${assetSections.join("\n")}`
      : `AVAILABLE ASSETS:\n${assetSections.join("\n")}`
    );
  }

  // Places
  const places = ctx.lugares_frequentes;
  if (Object.keys(places).length > 0) {
    const items = Object.entries(places).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join("\n");
    sections.push(isPt ? `LUGARES FREQUENTES:\n${items}` : `FREQUENT PLACES:\n${items}`);
  }

  // Recent memory
  const mem = ctx.memoria_recente;
  const memKeys = ['ultimo_post', 'ultimo_restaurante', 'ultima_marca_usada', 'ultima_viagem', 'ultimo_evento', 'contexto_narrativo'];
  const memItems = memKeys.filter(k => mem[k]).map(k => `  ${k}: ${mem[k]}`);
  if (memItems.length > 0) {
    sections.push(isPt 
      ? `MEMÓRIA RECENTE (evitar repetição):\n${memItems.join("\n")}`
      : `RECENT MEMORY (avoid repetition):\n${memItems.join("\n")}`
    );
  }

  // Commercial rules
  const rules = ctx.regras_comerciais;
  const ruleItems: string[] = [];
  if (rules.marcas_representadas.length > 0) {
    ruleItems.push(isPt 
      ? `  Marcas representadas: ${rules.marcas_representadas.join(", ")}`
      : `  Represented brands: ${rules.marcas_representadas.join(", ")}`
    );
  }
  if (rules.marcas_proibidas.length > 0) {
    ruleItems.push(isPt 
      ? `  ⚠️ MARCAS PROIBIDAS: ${rules.marcas_proibidas.join(", ")}`
      : `  ⚠️ FORBIDDEN BRANDS: ${rules.marcas_proibidas.join(", ")}`
    );
  }
  if (rules.concorrentes_diretos.length > 0) {
    ruleItems.push(isPt 
      ? `  ⚠️ CONCORRENTES (nunca mencionar): ${rules.concorrentes_diretos.join(", ")}`
      : `  ⚠️ COMPETITORS (never mention): ${rules.concorrentes_diretos.join(", ")}`
    );
  }
  if (ruleItems.length > 0) {
    sections.push(isPt 
      ? `REGRAS COMERCIAIS:\n${ruleItems.join("\n")}`
      : `COMMERCIAL RULES:\n${ruleItems.join("\n")}`
    );
  }

  if (sections.length === 0) return "";

  const header = isPt 
    ? "═══════ CONTEXTO PROFUNDO DO INFLUENCER (ADICIONAL) ═══════"
    : "═══════ DEEP INFLUENCER CONTEXT (ADDITIONAL) ═══════";
  const footer = isPt
    ? "═══════ FIM DO CONTEXTO PROFUNDO ═══════"
    : "═══════ END DEEP CONTEXT ═══════";

  return `\n${header}\n${sections.join("\n\n")}\n${footer}\n`;
}

/**
 * Get relevant assets for a specific content topic/category.
 */
export function getRelevantAssets(
  ctx: InfluencerDeepContext,
  topic: string,
  contentType?: string
): any[] {
  if (!ctx.hasData) return [];

  const topicLower = (topic || "").toLowerCase();
  const allAssets = Object.values(ctx.assets_disponiveis).flat();

  return allAssets.filter((asset: any) => {
    // Match by context_of_use
    if (asset.context && topicLower.includes(asset.context.toLowerCase())) return true;
    // Match by content_type
    if (contentType && asset.content_type && asset.content_type.toLowerCase().includes(contentType.toLowerCase())) return true;
    // Match by name
    if (asset.name && topicLower.includes(asset.name.toLowerCase())) return true;
    // Match active campaigns
    if (asset.active_campaign) return true;
    return false;
  }).slice(0, 5);
}

/**
 * Validate commercial conflicts before content generation.
 * Returns null if OK, or an error object if conflict detected.
 */
export function validateCommercialConflicts(
  ctx: InfluencerDeepContext,
  brandName?: string,
  category?: string
): { conflict: boolean; reason: string } | null {
  if (!ctx.hasData) return null;

  const rules = ctx.regras_comerciais;
  
  if (brandName) {
    const brandLower = brandName.toLowerCase();
    
    // Check if brand is explicitly forbidden
    if (rules.marcas_proibidas.some(b => b.toLowerCase() === brandLower)) {
      return { conflict: true, reason: `Marca "${brandName}" está na lista de marcas proibidas deste influenciador.` };
    }
    
    // Check if brand is a direct competitor of represented brands
    if (rules.concorrentes_diretos.some(c => c.toLowerCase() === brandLower)) {
      return { conflict: true, reason: `Marca "${brandName}" é concorrente direto de uma marca representada por este influenciador.` };
    }
  }

  if (category) {
    const catLower = category.toLowerCase();
    if (rules.categorias_sensiveis.some(c => c.toLowerCase() === catLower)) {
      return { conflict: true, reason: `Categoria "${category}" é considerada sensível para este influenciador.` };
    }
  }

  return null;
}

/**
 * Validate collab eligibility between influencers.
 */
export function validateCollabEligibility(
  ctx: InfluencerDeepContext,
  partnerInfluencerId: string
): { allowed: boolean; reason: string } {
  if (!ctx.hasData) return { allowed: true, reason: "No deep persona data" };

  const rules = ctx.regras_comerciais;

  if (!rules.collab_permitida) {
    return { allowed: false, reason: "Collab não permitida para este influenciador." };
  }

  if (rules.whitelist_collabs.length > 0 && !rules.whitelist_collabs.includes(partnerInfluencerId)) {
    return { allowed: false, reason: "Parceiro não está na whitelist de collabs." };
  }

  return { allowed: true, reason: "OK" };
}

/**
 * Update agent memory after content generation.
 * Non-blocking, logs errors but doesn't throw.
 */
export async function updateAgentMemoryAfterContent(
  supabase: SupabaseClient,
  influencerId: string,
  contentData: {
    topic?: string;
    brand?: string;
    restaurant?: string;
    place?: string;
    event?: string;
  }
): Promise<void> {
  try {
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (contentData.topic) updates.ultimo_post = contentData.topic;
    if (contentData.brand) updates.ultima_marca_usada = contentData.brand;
    if (contentData.restaurant) updates.ultimo_restaurante = contentData.restaurant;
    if (contentData.place) updates.ultima_viagem = contentData.place;
    if (contentData.event) updates.ultimo_evento = contentData.event;

    const contextParts: string[] = [];
    if (contentData.topic) contextParts.push(`Último post: ${contentData.topic}`);
    if (contentData.brand) contextParts.push(`Marca usada: ${contentData.brand}`);
    if (contextParts.length > 0) {
      updates.contexto_narrativo = contextParts.join(". ");
    }

    const { error } = await supabase
      .from("influencer_agent_memory")
      .upsert(
        { influencer_id: influencerId, ...updates },
        { onConflict: "influencer_id" }
      );

    if (error) {
      console.error("[updateAgentMemory] Error:", error);
    }
  } catch (err) {
    console.error("[updateAgentMemory] Non-fatal error:", err);
  }
}

// ═══════════════════════════════════════════════════════════════
// EXPLAINABILITY + CONFIDENCE + DM/WHATSAPP PREP
// ═══════════════════════════════════════════════════════════════

export interface DecisionExplanation {
  persona_usada: string[];
  assets_usados: string[];
  memoria_considerada: string[];
  regras_aplicadas: string[];
  conflitos_detectados: string[];
  decisao_resumo: string;
  needs_approval: boolean;
  approval_reason: string | null;
}

/**
 * Build a structured explanation of why the agent made a decision.
 * Used for internal observability and debugging.
 */
export function buildDecisionExplanation(
  ctx: InfluencerDeepContext,
  relevantAssets: any[],
  commercialConflict: { conflict: boolean; reason: string } | null,
  decision: string,
  confidenceScore: number
): DecisionExplanation {
  const persona_usada: string[] = [];
  const id = ctx.identidade;
  if (id.profissao) persona_usada.push(id.profissao);
  if (id.cidade) persona_usada.push(`mora em ${id.cidade}`);
  if (id.personalidade_palavras?.length) persona_usada.push(`personalidade: ${id.personalidade_palavras.join(", ")}`);
  
  const prof = ctx.contexto_profissional;
  if (prof.temas_principais?.length) persona_usada.push(`temas: ${prof.temas_principais.join(", ")}`);
  if (prof.especialidades?.length) persona_usada.push(`especialidades: ${prof.especialidades.join(", ")}`);

  const places = ctx.lugares_frequentes;
  if (places.locais?.length) persona_usada.push(`frequenta: ${places.locais.slice(0, 3).join(", ")}`);

  const assets_usados = relevantAssets.map((a: any) => `${a.name}${a.brand ? ` (${a.brand})` : ""}`);

  const memoria_considerada: string[] = [];
  const mem = ctx.memoria_recente;
  if (mem.ultimo_post) memoria_considerada.push(`último post: ${mem.ultimo_post}`);
  if (mem.ultimo_restaurante) memoria_considerada.push(`último restaurante: ${mem.ultimo_restaurante}`);
  if (mem.ultima_marca_usada) memoria_considerada.push(`última marca: ${mem.ultima_marca_usada}`);
  if (mem.contexto_narrativo) memoria_considerada.push(`contexto: ${mem.contexto_narrativo}`);

  const regras_aplicadas: string[] = [];
  const rules = ctx.regras_comerciais;
  if (rules.marcas_representadas.length) regras_aplicadas.push(`representa: ${rules.marcas_representadas.join(", ")}`);
  if (rules.marcas_proibidas.length) regras_aplicadas.push(`proibidas: ${rules.marcas_proibidas.join(", ")}`);
  if (!rules.collab_permitida) regras_aplicadas.push("collab não permitida");

  const conflitos_detectados: string[] = [];
  if (commercialConflict?.conflict) conflitos_detectados.push(commercialConflict.reason);

  // Determine if approval is needed
  let needs_approval = false;
  let approval_reason: string | null = null;

  if (commercialConflict?.conflict) {
    needs_approval = true;
    approval_reason = "Conflito comercial detectado";
  } else if (confidenceScore < 40) {
    needs_approval = true;
    approval_reason = "Score de confiança baixo";
  } else if (rules.categorias_sensiveis.length > 0 && confidenceScore < 60) {
    needs_approval = true;
    approval_reason = "Categorias sensíveis + confiança moderada";
  }

  return {
    persona_usada,
    assets_usados,
    memoria_considerada,
    regras_aplicadas,
    conflitos_detectados,
    decisao_resumo: decision,
    needs_approval,
    approval_reason,
  };
}

/**
 * Calculate a confidence score (0-100) based on context richness.
 */
export function calculateDecisionConfidence(ctx: InfluencerDeepContext): number {
  if (!ctx.hasData) return 15;

  let score = 0;

  // Persona completeness (up to 35 pts)
  if (Object.keys(ctx.identidade).length > 0) score += 8;
  if (Object.keys(ctx.estilo_de_vida).length > 0) score += 5;
  if (Object.keys(ctx.rotina_semanal).length > 0) score += 5;
  if (Object.keys(ctx.contexto_profissional).length > 0) score += 7;
  if (Object.keys(ctx.relacoes).length > 0) score += 3;
  if (Object.keys(ctx.marcas_e_parcerias).length > 0) score += 4;
  if (Object.keys(ctx.lugares_frequentes).length > 0) score += 3;

  // Assets available (up to 20 pts)
  const totalAssets = Object.values(ctx.assets_disponiveis).flat().length;
  score += Math.min(totalAssets * 2, 20);

  // Memory coherence (up to 20 pts)
  const mem = ctx.memoria_recente;
  if (mem.ultimo_post) score += 5;
  if (mem.ultimo_restaurante) score += 3;
  if (mem.ultima_marca_usada) score += 4;
  if (mem.contexto_narrativo) score += 5;
  if (mem.ultima_viagem) score += 3;

  // Commercial rules defined (up to 15 pts)
  const rules = ctx.regras_comerciais;
  if (rules.marcas_representadas.length > 0) score += 5;
  if (rules.marcas_proibidas.length > 0) score += 5;
  if (rules.concorrentes_diretos.length > 0) score += 5;

  // No conflicts = +10 pts
  score += 10;

  return Math.min(score, 100);
}

/**
 * Prepare context for future DM responses (no external API calls).
 */
export function prepareDMContext(
  ctx: InfluencerDeepContext,
  incomingMessage: string,
  senderName?: string
): {
  systemPromptSection: string;
  relevantAssets: any[];
  commercialCheck: ReturnType<typeof validateCommercialConflicts>;
  confidenceScore: number;
} {
  const relevantAssets = getRelevantAssets(ctx, incomingMessage);
  const commercialCheck = validateCommercialConflicts(ctx, undefined, undefined);
  const confidenceScore = calculateDecisionConfidence(ctx);

  const systemPromptSection = ctx.hasData
    ? `\n--- DM CONTEXT ---
Responding to: ${senderName || "follower"}
Message: "${incomingMessage}"

Use the influencer's personality, places they frequent, brands they use, and recent context to craft an authentic response.
${buildDeepContextPrompt(ctx, "pt-BR")}
--- END DM CONTEXT ---`
    : "";

  return { systemPromptSection, relevantAssets, commercialCheck, confidenceScore };
}

/**
 * Prepare context for future WhatsApp responses (no external API calls).
 */
export function prepareWhatsAppContext(
  ctx: InfluencerDeepContext,
  incomingMessage: string,
  senderName?: string
): {
  systemPromptSection: string;
  relevantAssets: any[];
  commercialCheck: ReturnType<typeof validateCommercialConflicts>;
  confidenceScore: number;
} {
  const relevantAssets = getRelevantAssets(ctx, incomingMessage);
  const commercialCheck = validateCommercialConflicts(ctx, undefined, undefined);
  const confidenceScore = calculateDecisionConfidence(ctx);

  const systemPromptSection = ctx.hasData
    ? `\n--- WHATSAPP CONTEXT ---
Responding to: ${senderName || "contact"}
Message: "${incomingMessage}"

This is a more personal/direct channel. Use informal, warm tone matching the influencer's personality.
Leverage knowledge of their routine, places, and recent activities for natural responses.
${buildDeepContextPrompt(ctx, "pt-BR")}
--- END WHATSAPP CONTEXT ---`
    : "";

  return { systemPromptSection, relevantAssets, commercialCheck, confidenceScore };
}
