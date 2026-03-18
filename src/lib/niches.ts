// Centralized niche configuration
// This file defines all available niches with their display names, slugs, and styles

export type NicheKey = 
  | 'Food' 
  | 'Fitness' 
  | 'Parenthood' 
  | 'Fashion' 
  | 'Lifestyle'
  | 'Beauty'
  | 'Travel'
  | 'Tech'
  | 'Education'
  | 'Business'
  | 'Finance'
  | 'Gaming'
  | 'Humor'
  | 'Wellness'
  | 'Pets'
  | 'Religion'
  | 'DIY';

export interface NicheConfig {
  key: NicheKey;
  slug: string;
  labelPtBR: string;
  labelEnUS: string;
  description?: string;
  colorVar: string; // CSS variable name without --
  status: 'active' | 'inactive';
}

export const NICHES: NicheConfig[] = [
  // Original 5 niches (preserved)
  {
    key: 'Food',
    slug: 'food',
    labelPtBR: 'Food & Gastronomia',
    labelEnUS: 'Food & Gastronomy',
    description: 'Culinária, receitas, restaurantes e gastronomia',
    colorVar: 'niche-food',
    status: 'active',
  },
  {
    key: 'Fitness',
    slug: 'fitness',
    labelPtBR: 'Fitness & Saúde',
    labelEnUS: 'Fitness & Health',
    description: 'Exercícios, treinos, vida saudável',
    colorVar: 'niche-fitness',
    status: 'active',
  },
  {
    key: 'Parenthood',
    slug: 'parenthood',
    labelPtBR: 'Parenthood / Família',
    labelEnUS: 'Parenthood / Family',
    description: 'Maternidade, paternidade, vida em família',
    colorVar: 'niche-parenthood',
    status: 'active',
  },
  {
    key: 'Fashion',
    slug: 'fashion',
    labelPtBR: 'Moda (Fashion)',
    labelEnUS: 'Fashion',
    description: 'Moda, tendências, looks e estilo',
    colorVar: 'niche-fashion',
    status: 'active',
  },
  {
    key: 'Lifestyle',
    slug: 'lifestyle',
    labelPtBR: 'Lifestyle',
    labelEnUS: 'Lifestyle',
    description: 'Estilo de vida, rotinas, bem-viver',
    colorVar: 'niche-lifestyle',
    status: 'active',
  },
  // New 10 niches
  {
    key: 'Beauty',
    slug: 'beauty',
    labelPtBR: 'Beleza & Skincare',
    labelEnUS: 'Beauty & Skincare',
    description: 'Maquiagem, cuidados com a pele, beleza',
    colorVar: 'niche-beauty',
    status: 'active',
  },
  {
    key: 'Travel',
    slug: 'travel',
    labelPtBR: 'Viagem (Travel)',
    labelEnUS: 'Travel',
    description: 'Viagens, turismo, destinos',
    colorVar: 'niche-travel',
    status: 'active',
  },
  {
    key: 'Tech',
    slug: 'tech',
    labelPtBR: 'Tecnologia & Gadgets',
    labelEnUS: 'Technology & Gadgets',
    description: 'Tecnologia, gadgets, inovação',
    colorVar: 'niche-tech',
    status: 'active',
  },
  {
    key: 'Education',
    slug: 'education',
    labelPtBR: 'Educação & Conhecimento',
    labelEnUS: 'Education & Knowledge',
    description: 'Ensino, aprendizado, desenvolvimento pessoal',
    colorVar: 'niche-education',
    status: 'active',
  },
  {
    key: 'Business',
    slug: 'business',
    labelPtBR: 'Empreendedorismo & Negócios',
    labelEnUS: 'Entrepreneurship & Business',
    description: 'Negócios, empreendedorismo, startups',
    colorVar: 'niche-business',
    status: 'active',
  },
  {
    key: 'Finance',
    slug: 'finance',
    labelPtBR: 'Finanças Pessoais & Investimentos',
    labelEnUS: 'Personal Finance & Investments',
    description: 'Finanças, investimentos, economia pessoal',
    colorVar: 'niche-finance',
    status: 'active',
  },
  {
    key: 'Gaming',
    slug: 'gaming',
    labelPtBR: 'Games & Streaming',
    labelEnUS: 'Gaming & Streaming',
    description: 'Jogos, streaming, e-sports',
    colorVar: 'niche-gaming',
    status: 'active',
  },
  {
    key: 'Humor',
    slug: 'humor',
    labelPtBR: 'Humor & Entretenimento',
    labelEnUS: 'Humor & Entertainment',
    description: 'Comédia, entretenimento, diversão',
    colorVar: 'niche-humor',
    status: 'active',
  },
  {
    key: 'Wellness',
    slug: 'wellness',
    labelPtBR: 'Coaching & Desenvolvimento Pessoal',
    labelEnUS: 'Coaching & Personal Development',
    description: 'Coaching, motivação, desenvolvimento pessoal, mindset',
    colorVar: 'niche-wellness',
    status: 'active',
  },
  {
    key: 'Pets',
    slug: 'pets',
    labelPtBR: 'Pets & Animais',
    labelEnUS: 'Pets & Animals',
    description: 'Animais de estimação, cuidados com pets',
    colorVar: 'niche-pets',
    status: 'active',
  },
  {
    key: 'Religion',
    slug: 'religion',
    labelPtBR: 'Religião & Fé',
    labelEnUS: 'Religion & Faith',
    description: 'Espiritualidade, fé cristã, reflexões',
    colorVar: 'niche-religion',
    status: 'active',
  },
  {
    key: 'DIY',
    slug: 'diy',
    labelPtBR: 'DIY & Reparos',
    labelEnUS: 'DIY & Home Repair',
    description: 'Pequenos reparos, consertos, manutenção doméstica, crafts utilitários',
    colorVar: 'niche-diy',
    status: 'active',
  },
];

// Helper to get active niches only
export const getActiveNiches = () => NICHES.filter(n => n.status === 'active');

// Helper to get niche by key
export const getNicheByKey = (key: NicheKey): NicheConfig | undefined => 
  NICHES.find(n => n.key === key);

// Helper to get niche label by key and language
export const getNicheLabel = (key: NicheKey, lang: 'pt-BR' | 'en-US'): string => {
  const niche = getNicheByKey(key);
  if (!niche) return key;
  return lang === 'pt-BR' ? niche.labelPtBR : niche.labelEnUS;
};

// All niche keys for type validation
export const NICHE_KEYS: NicheKey[] = NICHES.map(n => n.key);
