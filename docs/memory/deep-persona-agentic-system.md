# Memory: influencers/deep-persona-agentic-system
Updated: 2026-03-11

O sistema de 'Persona IA' (Deep Persona) é uma camada de inteligência aditiva que NÃO substitui a persona base nem altera fluxos existentes.

## Tabelas
- `influencer_persona_expanded` — identidade profunda, estilo de vida, rotina, relações + regras comerciais (marcas_representadas, marcas_proibidas, categorias_sensiveis, concorrentes_diretos, collab_permitida, whitelist_collabs)
- `influencer_assets` — biblioteca de assets contextuais (produtos, restaurantes, lugares, cenários, etc.)
- `influencer_agent_memory` — memória narrativa recente (ultimo_post, ultimo_restaurante, ultima_marca_usada, etc.)

## Módulo Compartilhado
`supabase/functions/_shared/build-influencer-context.ts` expõe:
- `buildInfluencerContext(supabase, influencer_id)` — monta objeto unificado de contexto profundo
- `buildDeepContextPrompt(ctx, language)` — converte contexto em bloco de texto para injeção em prompts
- `getRelevantAssets(ctx, topic, contentType)` — filtra assets relevantes por tópico/categoria
- `validateCommercialConflicts(ctx, brandName, category)` — valida conflitos comerciais antes de gerar conteúdo
- `validateCollabEligibility(ctx, partnerInfluencerId)` — valida elegibilidade de collab
- `updateAgentMemoryAfterContent(supabase, influencer_id, data)` — atualiza memória narrativa após geração

## Integração
- **generate-content**: Busca contexto profundo após persona, injeta como seção adicional no system prompt, atualiza memória do agente após geração
- **simulate-influencer-decision**: Busca contexto profundo e injeta no user prompt para decisões mais inteligentes
- O contexto é SEMPRE opcional — se não existir dados, retorna string vazia sem erros

## UI
- Aba "Persona IA" no detalhe do influencer com cards para todas as seções
- Card de Regras Comerciais mostrando marcas representadas/proibidas, concorrentes, categorias sensíveis
- Modal "Importar Vida" com entrevista guiada de 30 perguntas
- Biblioteca de Assets e Memória Recente como seções independentes
