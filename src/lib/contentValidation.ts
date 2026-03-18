import { z } from 'zod';

// Schema for B2C campaign content validation
export const b2cCampaignSchema = z.object({
  companyDescription: z
    .string()
    .trim()
    .min(20, { message: "Descrição deve ter pelo menos 20 caracteres" })
    .max(2000, { message: "Descrição deve ter no máximo 2000 caracteres" }),
  campaignPrompt: z
    .string()
    .trim()
    .min(10, { message: "Descrição da campanha deve ter pelo menos 10 caracteres" })
    .max(1000, { message: "Descrição da campanha deve ter no máximo 1000 caracteres" }),
  externalLinks: z.array(z.object({
    type: z.enum(['website', 'instagram', 'menu', 'landing', 'other']),
    url: z.string().url({ message: "URL inválida" }).max(500),
    label: z.string().max(100).optional(),
  })).max(5, { message: "Máximo de 5 links permitidos" }).optional(),
});

// Blocked content patterns (expanded list)
const BLOCKED_PATTERNS = {
  adult: [
    /\b(sexo|porn|nude|nua|nudes|escort|acompanhante|sensual|erótic|erotico|fetiche|xxx|onlyfans)\b/gi,
    /\b(prostitui|strip|stripper|cam\s*girl|sexcam)\b/gi,
  ],
  political: [
    /\b(partido|político|politico|eleição|eleicao|candidato|voto|votar|campanha\s+eleitoral)\b/gi,
    /\b(lula|bolsonaro|pt\s|psdb|mdb|governo\s+federal|direita|esquerda|comunis|fascis)\b/gi,
    /\b(impeachment|golpe\s+de\s+estado|ditadura)\b/gi,
  ],
  illegal: [
    /\b(drogas|cocaína|cocaina|maconha|crack|heroína|heroina|tráfico|trafico|traficante)\b/gi,
    /\b(arma|munição|municao|explosivo|bomba|terroris|lavagem\s+de\s+dinheiro)\b/gi,
    /\b(pirataria|falsificad|contrabando|roubo|furto|assalto)\b/gi,
    /\b(hack|invasão\s+de|invadir\s+sistema|ddos|phishing)\b/gi,
  ],
  sensitive: [
    /\b(suicídio|suicidio|automutilação|automutilacao|depressão\s+grave|anorexia|bulimia)\b/gi,
    /\b(abuso\s+(sexual|infantil)|pedofilia|estupro)\b/gi,
    /\b(racis|nazis|supremac|antissemit|xenofob|homofob|transfob)\b/gi,
  ],
  inappropriate: [
    /\b(puta|caralho|foda-se|fodase|vai\s+se\s+foder|cu\s|cuzão|cuzao|merda|bosta)\b/gi,
    /\b(viado|viadinho|bicha|sapatão|sapatao)\b/gi,
    /\b(gordo|gorda|baleia|anoréxic)\b/gi,
  ],
  scam: [
    /\b(ganhe\s+dinheiro\s+fácil|fique\s+rico|enriqueça\s+rápido|sem\s+esforço)\b/gi,
    /\b(pirâmide|piramide|esquema\s+ponzi|multinível|multinivel|mmn)\b/gi,
    /\b(100%\s+garantido|lucro\s+garantido|retorno\s+certo)\b/gi,
  ],
};

export interface ContentValidationResult {
  isValid: boolean;
  errors: string[];
  blockedCategories: string[];
  sanitizedContent?: {
    companyDescription: string;
    campaignPrompt: string;
  };
}

/**
 * Validates content for B2C campaigns
 * Blocks adult, political, illegal, sensitive, and inappropriate content
 */
export const validateB2CContent = (
  companyDescription: string,
  campaignPrompt: string
): ContentValidationResult => {
  const errors: string[] = [];
  const blockedCategories: string[] = [];
  const textToCheck = `${companyDescription} ${campaignPrompt}`.toLowerCase();

  // Check each category
  for (const [category, patterns] of Object.entries(BLOCKED_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(textToCheck)) {
        if (!blockedCategories.includes(category)) {
          blockedCategories.push(category);
        }
      }
    }
  }

  // Generate user-friendly error messages
  if (blockedCategories.includes('adult')) {
    errors.push("Conteúdo adulto ou sexual não é permitido.");
  }
  if (blockedCategories.includes('political')) {
    errors.push("Conteúdo político ou eleitoral não é permitido.");
  }
  if (blockedCategories.includes('illegal')) {
    errors.push("Referências a atividades ilegais não são permitidas.");
  }
  if (blockedCategories.includes('sensitive')) {
    errors.push("Conteúdo sensível ou prejudicial não é permitido.");
  }
  if (blockedCategories.includes('inappropriate')) {
    errors.push("Linguagem inapropriada detectada. Por favor, revise o texto.");
  }
  if (blockedCategories.includes('scam')) {
    errors.push("Promessas de ganhos irreais ou esquemas suspeitos não são permitidos.");
  }

  const isValid = errors.length === 0;

  return {
    isValid,
    errors,
    blockedCategories,
    sanitizedContent: isValid ? {
      companyDescription: companyDescription.trim(),
      campaignPrompt: campaignPrompt.trim(),
    } : undefined,
  };
};

/**
 * Converts user-friendly campaign description to internal structured prompt
 * This abstracts the technical prompt from the end user
 */
export const buildInternalPrompt = (
  companyDescription: string,
  campaignPrompt: string,
  companyImages: string[],
  externalLinks: { type: string; url: string; label?: string }[]
): string => {
  const parts: string[] = [];

  // Company context
  parts.push(`[CONTEXTO DA EMPRESA]`);
  parts.push(companyDescription);

  // Images context
  if (companyImages.length > 0) {
    parts.push(`\n[ASSETS VISUAIS DISPONÍVEIS]`);
    parts.push(`A empresa forneceu ${companyImages.length} imagem(ns) de referência (logos, produtos, fotos).`);
  }

  // Links context
  if (externalLinks.length > 0) {
    parts.push(`\n[LINKS DE REFERÊNCIA]`);
    externalLinks.forEach(link => {
      const label = link.label || link.type;
      parts.push(`- ${label}: ${link.url}`);
    });
  }

  // Campaign objective
  parts.push(`\n[OBJETIVO DA CAMPANHA]`);
  parts.push(campaignPrompt);

  // Instructions for AI (not visible to user)
  parts.push(`\n[INSTRUÇÕES INTERNAS]`);
  parts.push(`- Criar conteúdo autêntico e engajador baseado no contexto acima`);
  parts.push(`- Manter o tom coerente com a marca descrita`);
  parts.push(`- Evitar promessas irreais ou exageros`);
  parts.push(`- Usar linguagem natural e acessível`);
  parts.push(`- Adaptar ao estilo do influenciador selecionado`);

  return parts.join('\n');
};

/**
 * Check if a B2C campaign has exceeded free generation limit
 */
export const hasExceededFreeGenerations = (generationCount: number): boolean => {
  const FREE_GENERATION_LIMIT = 2;
  return generationCount >= FREE_GENERATION_LIMIT;
};

/**
 * Get remaining free generations
 */
export const getRemainingFreeGenerations = (generationCount: number): number => {
  const FREE_GENERATION_LIMIT = 2;
  return Math.max(0, FREE_GENERATION_LIMIT - generationCount);
};
