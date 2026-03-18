export type Objective = "ads" | "social" | "institucional";

export interface FormatOption {
  id: string;
  label: string;
  aspect: string;
  dimensions: string;
  category: "digital" | "impresso";
  tips: string[];
}

export const OBJECTIVE_LABELS: Record<Objective, string> = {
  ads: "Anúncios / Ads",
  social: "Social Media",
  institucional: "Institucional",
};

export const FORMAT_MAP: Record<Objective, FormatOption[]> = {
  ads: [
    {
      id: "instagram_feed",
      label: "Instagram Feed",
      aspect: "1:1",
      dimensions: "1080×1080",
      category: "digital",
      tips: [
        "Use texto grande e legível (mín. 24pt)",
        "CTA claro e visível no centro ou rodapé",
        "Limite texto a 20% da área (regra do Facebook Ads)",
      ],
    },
    {
      id: "instagram_story",
      label: "Instagram Story",
      aspect: "9:16",
      dimensions: "1080×1920",
      category: "digital",
      tips: [
        "Zona segura: evite texto nos 14% superior e inferior",
        "CTA no terço inferior, acima do 'Saiba mais'",
        "Fontes grandes (mín. 32pt) — é mobile-first",
      ],
    },
    {
      id: "google_ads",
      label: "Google Ads",
      aspect: "16:9",
      dimensions: "1200×628",
      category: "digital",
      tips: [
        "Imagem clara sem excesso de texto",
        "Logo visível mas não dominante",
        "Contraste alto para destaque em feeds",
      ],
    },
    {
      id: "banner_web",
      label: "Banner Web",
      aspect: "16:9",
      dimensions: "1920×1080",
      category: "digital",
      tips: [
        "Resolução mínima 72dpi para web",
        "Peso máximo recomendado: 200KB",
        "Considere versões responsivas (mobile + desktop)",
      ],
    },
    {
      id: "whatsapp_status",
      label: "WhatsApp Status",
      aspect: "9:16",
      dimensions: "1080×1920",
      category: "digital",
      tips: [
        "Mesmo formato do Story (9:16)",
        "Texto grande e direto — visualização rápida",
        "Evite detalhes pequenos que se perdem na compressão",
      ],
    },
  ],
  social: [
    {
      id: "instagram_feed",
      label: "Instagram Feed",
      aspect: "1:1",
      dimensions: "1080×1080",
      category: "digital",
      tips: [
        "Mantenha identidade visual consistente",
        "Equilíbrio entre imagem e espaço negativo",
        "Hashtags e CTA na legenda, não na arte",
      ],
    },
    {
      id: "instagram_story",
      label: "Instagram Story",
      aspect: "9:16",
      dimensions: "1080×1920",
      category: "digital",
      tips: [
        "Use stickers e elementos interativos como referência",
        "Zona segura: evite texto nos 14% topo/base",
        "Inclua enquetes ou CTAs de engajamento",
      ],
    },
    {
      id: "instagram_reels",
      label: "Instagram Reels",
      aspect: "9:16",
      dimensions: "1080×1920",
      category: "digital",
      tips: [
        "Thumbnail atrativo — primeiro frame importa",
        "Texto na zona segura central",
        "Design que funciona com e sem áudio",
      ],
    },
    {
      id: "linkedin_post",
      label: "LinkedIn Post",
      aspect: "1:1",
      dimensions: "1200×1200",
      category: "digital",
      tips: [
        "Tom profissional e corporativo",
        "Fontes sóbrias (sem excesso de cores vibrantes)",
        "Dados e estatísticas geram mais engajamento",
      ],
    },
    {
      id: "youtube_thumb",
      label: "YouTube Thumbnail",
      aspect: "16:9",
      dimensions: "1280×720",
      category: "digital",
      tips: [
        "Rosto humano gera +30% cliques",
        "Texto curto (3-5 palavras) em fonte bold",
        "Contraste extremo: fundo vs. texto",
      ],
    },
    {
      id: "generic",
      label: "Post Genérico",
      aspect: "1:1",
      dimensions: "1080×1080",
      category: "digital",
      tips: [
        "Formato universal para qualquer plataforma",
        "Mantenha margens de segurança de 5%",
        "Exporte em PNG para melhor qualidade",
      ],
    },
  ],
  institucional: [
    {
      id: "post_institucional",
      label: "Post Institucional",
      aspect: "1:1",
      dimensions: "1080×1080",
      category: "digital",
      tips: [
        "Priorize logo e identidade visual da marca",
        "Tom sóbrio e alinhado aos valores da empresa",
        "Evite promoções — foco em branding",
      ],
    },
    {
      id: "apresentacao",
      label: "Apresentação",
      aspect: "16:9",
      dimensions: "1920×1080",
      category: "digital",
      tips: [
        "Layout limpo com hierarquia clara",
        "Máximo de 6 linhas de texto por slide",
        "Use gráficos e ícones em vez de blocos de texto",
      ],
    },
    {
      id: "assinatura_email",
      label: "Assinatura de E-mail",
      aspect: "16:9",
      dimensions: "600×200",
      category: "digital",
      tips: [
        "Largura máxima: 600px (compatibilidade com clientes de e-mail)",
        "Logo + nome + cargo + contato",
        "Exporte em PNG com fundo transparente",
      ],
    },
    {
      id: "panfleto_a5",
      label: "Panfleto A5",
      aspect: "3:4",
      dimensions: "148×210mm",
      category: "impresso",
      tips: [
        "Margem de sangria: 3mm em cada lado",
        "Resolução mínima: 300dpi",
        "Cores em CMYK para impressão fiel",
      ],
    },
    {
      id: "cartao_visita",
      label: "Cartão de Visita",
      aspect: "16:9",
      dimensions: "90×50mm",
      category: "impresso",
      tips: [
        "Margem de segurança: 3mm (sangria) + 5mm (texto)",
        "Fonte mínima: 7pt para legibilidade",
        "Resolução: 300dpi em CMYK",
      ],
    },
    {
      id: "papel_timbrado",
      label: "Papel Timbrado",
      aspect: "3:4",
      dimensions: "A4 210×297mm",
      category: "impresso",
      tips: [
        "Logo no topo, dados legais no rodapé",
        "Área útil de texto: margens de 2.5cm",
        "Resolução: 300dpi, CMYK",
      ],
    },
    {
      id: "cracha",
      label: "Crachá",
      aspect: "3:4",
      dimensions: "86×54mm",
      category: "impresso",
      tips: [
        "Área para foto 3×4 ou circular",
        "Nome em destaque (mín. 12pt)",
        "QR code opcional para identificação digital",
      ],
    },
  ],
};

/** Get CSS aspect-ratio value for preview placeholder */
export function getAspectCss(aspect: string): string {
  const map: Record<string, string> = {
    "1:1": "1/1",
    "9:16": "9/16",
    "16:9": "16/9",
    "3:4": "3/4",
    "4:5": "4/5",
  };
  return map[aspect] || "1/1";
}

/** Get max-width for preview based on aspect */
export function getPreviewMaxWidth(aspect: string): string {
  const map: Record<string, string> = {
    "1:1": "360px",
    "9:16": "280px",
    "16:9": "480px",
    "3:4": "300px",
    "4:5": "320px",
  };
  return map[aspect] || "360px";
}
