# 📋 MAPA DO SISTEMA INFLUENCER OS
**Data de Geração:** 2026-02-07  
**Modo:** Somente leitura - Documentação do estado atual em produção

---

## 1. MÓDULOS EXISTENTES

| # | Módulo | Função Principal | Ativo | Uso Cliente | Crítico | Estabilidade |
|---|--------|------------------|-------|-------------|---------|--------------|
| 1 | **Fábrica de Conteúdo** | Gera imagens/textos para influenciadores (FeedPost, Story) | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 2 | **Visual Factory** | Pipeline de geração de imagens com Lovable AI | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 3 | **Persona Engine** | Gerencia personas dos influenciadores (bio, tom, limites) | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 4 | **Wizard de Criação de Influenciador** | Fluxo público de criação de influenciador virtual | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 5 | **Portal do Cliente (B2B)** | Dashboard de clientes marca com conteúdos e campanhas | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 6 | **Sistema de Campanhas Internas** | Geração de artes para marcas com influenciadores | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 7 | **Account Home (Criador)** | Dashboard do criador com influenciadores, campanhas, carteira | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 8 | **Scheduler** | Agendamento de publicações | ✅ | ❌ | ❌ | ESTÁVEL |
| 9 | **Campanhas B2C** | Campanhas pagas por anunciantes externos | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 10 | **Video Engine** | Geração de VideoShort com voz (HeyGen, ElevenLabs, Runway) | ✅ | ⚠️ Parcial | ⚠️ | FRÁGIL |
| 11 | **Instagram Publisher** | Publicação automática via API do Instagram | ✅ | ❌ | ⚠️ | FRÁGIL |
| 12 | **Sistema de Subscriptions** | Planos, créditos, ciclos mensais | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 13 | **Carteira do Usuário** | Saldo em centavos, transações, saques | ✅ | ✅ | ✅ CORE | ESTÁVEL |
| 14 | **ORA (Angélica)** | Sistema especial para a influenciadora Angélica | ✅ | ❌ | ❌ | EXPERIMENTAL |
| 15 | **Admin Dashboard** | Painel administrativo completo | ✅ | ❌ | ✅ CORE | ESTÁVEL |
| 16 | **Diagnósticos** | Logs, auditoria, testes do sistema | ✅ | ❌ | ❌ | ESTÁVEL |
| 17 | **Waitlist** | Lista de espera para novos usuários | ✅ | ❌ | ❌ | ESTÁVEL |
| 18 | **Brand Portal (Legacy)** | Portal de marcas legacy (brand_users) | ⚠️ | ❌ | ❌ | EXPERIMENTAL |

---

## 2. FLUXO DE CRIAÇÃO DE INFLUENCIADOR

### 2.1 Wizard Público (`CreateVirtualInfluencerWizard.tsx`)

| Etapa | Nome | Ação | Automático? |
|-------|------|------|-------------|
| 1 | **Persona** | Usuário define nome, gênero, nicho, descrição, tom, limites | ❌ Manual |
| 2 | **Foto Âncora** | Upload OU geração AI via `generate-profile-photo` | Híbrido |
| 3 | **Voz** | Seleção de voz ElevenLabs ou custom | ❌ Manual |
| 4 | **Plano de Vida** | Escolha do plano (Starter/Growth/Pro) | ❌ Manual |
| 5 | **Pré-visualização** | Preview do influenciador antes de confirmar | ❌ Manual |
| 6 | **Ativação** | Criação do registro no banco | ✅ Automático |

### 2.2 Registros Criados na Ativação

| Tabela | Dados |
|--------|-------|
| `influencers` | Dados básicos: nome, handle, niche, gender, anchor_face_url, owner_user_id |
| `personas` | Bio, voice_style, content_pillars, do_list, dont_list, forbidden_topics |
| `influencer_subscriptions` | Plano escolhido, ciclo, status |
| `safety_rules` | Limites de posts/replies por dia |
| `content_decision_rules` | Frequência de posts/stories/reels |

### 2.3 Persistência de Rascunho no Wizard

O wizard salva automaticamente o estado no `localStorage` (chave: `influencer-wizard-draft`) com debounce de 500ms. Campos transientes (isGenerating, isCreating, etc.) são excluídos da persistência. Ao retornar, o rascunho é restaurado automaticamente com notificação toast.

### 2.4 Gêmeo Digital

**Status:** NÃO IMPLEMENTADO como feature separada. O conceito existe na nomenclatura mas o fluxo é o mesmo de criação de influenciador virtual.

### 2.5 Identidade Visual

- A foto âncora (`anchor_face_url`) é a fonte de verdade única
- Não pode ser alterada por processos automáticos (Golden Rule)
- A fase de Identity Pack (variações) está deprecated para novos influenciadores
- A consistência facial é aplicada diretamente durante a geração de conteúdo via Digital Twin Protocol
- Influenciadores existentes com Identity Pack 'Ready' continuam funcionais

---

## 3. FÁBRICA DE CONTEÚDO

### 3.1 Como Conteúdos São Gerados

| Componente | Arquivo | Função |
|------------|---------|--------|
| UI Admin | `ContentFactory.tsx` | Interface para gerar manualmente |
| Edge Function principal | `generate-content/index.ts` (1745 linhas) | Lógica de geração de texto + prompt visual |
| Visual Worker | `visual-queue-worker/index.ts` | Processa fila de imagens |
| Daily Runner | `daily-master-runner/index.ts` | Execução automática diária |
| Scheduler | `auto-schedule/index.ts` | Agendamento automático |

### 3.2 Tipos de Conteúdo

| Tipo | Descrição | Visual | Texto |
|------|-----------|--------|-------|
| `FeedPost` | Post de feed Instagram | ✅ Imagem 1:1 ou 4:5 | ✅ Caption + hashtags |
| `Story` | Story vertical 9:16 | ✅ Imagem vertical | ✅ Texto curto (≤120 chars) |
| `VideoShort` | Vídeo curto/Reels | ✅ Vídeo | ✅ Script + caption |

### 3.3 Inputs Utilizados na Geração

| Input | Origem | Obrigatório |
|-------|--------|-------------|
| `anchor_face_url` | Tabela `influencers` | ✅ |
| `persona.voice_style` | Tabela `personas` | ✅ |
| `persona.content_pillars` | Tabela `personas` | ✅ |
| `persona.dont_list` | Tabela `personas` | ❌ |
| `persona.forbidden_topics` | Tabela `personas` | ❌ |
| `influencer.niche` | Tabela `influencers` | ✅ |
| `influencer.language` | Tabela `influencers` | ✅ (default: pt-BR) |
| `content_decision_rules` | Tabela dedicada | ❌ |
| `influencer_creative_memory` | Últimos 5 conteúdos | ❌ (anti-repetição) |

### 3.4 Outputs Gerados por Conteúdo

| Campo | Descrição |
|-------|-----------|
| `topic` | Tema do conteúdo |
| `hook_a`, `hook_b` | Ganchos alternativos |
| `caption_v1`, `v2`, `v3` | 3 versões de legenda |
| `media_prompt` | Prompt para geração visual |
| `media_prompt_final` | Prompt final com identity enforcement |
| `hashtags` | Hashtags sugeridas |
| `cta` | Call-to-action |
| `visual_asset_url` | URL da imagem gerada (armazenada no bucket visual-assets) |
| `visual_status` | None → VisualQueued → VisualGenerating → VisualGenerated/VisualFailed |
| `format_type` | StaticPhoto, SelfiePhoto, Carousel, ReelVideo, Story |

### 3.5 Pipeline de Geração Visual

```
content_items.visual_status = 'None'
    ↓ (generate-content seta para 'VisualQueued')
visual_status = 'VisualQueued'
    ↓ (visual-queue-worker processa)
visual_status = 'VisualGenerating'
    ↓ (Lovable AI gera imagem + validação de identidade)
visual_status = 'VisualGenerated' (sucesso) ou 'VisualFailed' (falha)
```

### 3.6 Sistema Anti-Repetição

| Mecanismo | Descrição |
|-----------|-----------|
| **Creative Memory** | Janela de 5 itens bloqueando direção, enquadramento, emoção, estrutura repetidos |
| **Topic Memory** | Análise de até 20 tópicos recentes para evitar temas similares |
| **Angélica Override** | Metáforas proibidas específicas (linha reta, jornada, curvas, etc.) |
| **Duplicate Guard** | Rejeição de imagens com similaridade ≥ 0.6 à anchor photo |
| **Content Audit** | Registro de prompts e scores de similaridade para diagnóstico |

### 3.7 Limitações Conhecidas

| Limitação | Descrição |
|-----------|-----------|
| **Identidade imperfeita** | Imagens geradas podem variar do anchor photo |
| **Limite de créditos** | Depende de `influencer_subscriptions.weekly_slots` |
| **Rate limits** | Lovable AI tem limites de requisição |
| **Carousel não suportado** | Apenas imagens únicas |
| **Vídeo experimental** | Pipeline de vídeo ainda instável |
| **Story single screen** | Forçado para tela única, multi-screen sanitizado |

### 3.8 Pontos de Intervenção Humana

- Admin pode gerar manualmente via botão (bypass automation check)
- Admin pode regenerar texto ou visual individualmente
- Admin pode aprovar/rejeitar conteúdo
- Admin pode editar caption antes de publicar
- Admin pode importar vídeos manualmente (VideoImportModal)

### 3.9 Isolamento com Campanhas

A Fábrica de Conteúdo filtra explicitamente `campaign_id IS NULL`. Conteúdos de campanhas internas são geridos exclusivamente no menu "Artes de Campanhas" (`/campaign-assets`).

---

## 4. GESTÃO, CLIENTES E PLANOS

### 4.1 Modelo Multi-Tenant

| Entidade | Descrição | Campo de Isolamento |
|----------|-----------|---------------------|
| `brand_clients` | Clientes marca (B2B) | `user_id` (Supabase Auth) |
| `influencers.owner_user_id` | Criadores que possuem influenciadores | `owner_user_id` |
| `influencers.brand_client_id` | Influenciadores de clientes marca | `brand_client_id` |
| `influencers.owner_type` | Tipo de posse | 'internal', 'user_created', 'brand' |
| `campaigns.b2c_user_id` | Campanhas B2C de anunciantes | `b2c_user_id` |
| `campaigns.owner_brand_client_id` | Campanhas internas de clientes | `owner_brand_client_id` |

### 4.2 Visibilidade por Papel

| Papel | Rota de Acesso | O que vê |
|-------|----------------|----------|
| **Admin** | `/dashboard` | TUDO - todos influenciadores, campanhas, usuários, financeiro |
| **Cliente Marca (B2B)** | `/client` | Apenas influenciadores vinculados ao seu `brand_client_id`, seus conteúdos e campanhas |
| **Criador** | `/account` | Apenas influenciadores onde é `owner_user_id`, campanhas de seus influenciadores, carteira |
| **Anunciante (B2C)** | `/ads/campanhas` | Apenas suas campanhas criadas via wizard |
| **Brand Portal (Legacy)** | `/brand-portal` | Campanhas vinculadas ao `brand_id` |

### 4.3 Sistema de Planos B2B

**Tabela `brand_plans`:**

| Campo | Descrição |
|-------|-----------|
| `code` | Identificador (ex: "growth_foto") |
| `name` | Nome do plano (ex: "Growth") |
| `tier` | Nível do plano |
| `monthly_price_brl` | Preço mensal em BRL |
| `included_static_posts` | Posts incluídos/mês |
| `monthly_stories` | Stories incluídos/mês |
| `included_videos` | Vídeos incluídos/mês |
| `included_internal_campaign_assets` | Assets de campanha/mês |
| `campaign_revenue_share_percent` | % de revenue share |
| `weekly_posts`, `weekly_stories`, `weekly_videos` | Limites semanais |

**Tabela `brand_subscriptions`:**

| Campo | Descrição |
|-------|-----------|
| `brand_client_id` | Cliente vinculado |
| `plan_id` | FK para brand_plans |
| `cycle_start`, `cycle_end` | Período do ciclo |
| `status` | active, grace, suspended |
| `agreed_monthly_price` | Preço acordado (pode diferir do plano padrão) |
| `revenue_share_percent` | Override de revenue share |
| `is_legacy` | Flag para clientes legados |
| `grace_days` | Dias de carência |
| `renew_day_of_month` | Dia de renovação |
| `extra_internal_assets` | Créditos extras além do plano |
| `mercadopago_preapproval_id` | Integração MercadoPago (mocked) |

### 4.4 Sistema de Planos para Criadores

**Tabela `subscription_plans`:**
Planos Starter, Growth e Pro para criadores com preços de R$ 149 a R$ 2.999.

**Tabela `influencer_subscriptions`:**
Vincula influenciadores a planos com ciclos, créditos semanais e status.

### 4.5 Sistema de Créditos B2B

**Tabela `brand_credits_ledger`:**

| Campo | Descrição |
|-------|-----------|
| `brand_client_id` | FK para brand_clients |
| `credit_type` | Enum: static_post, video, internal_asset |
| `delta` | +N (grant) ou -1 (consumo) |
| `cycle_key` | YYYY-MM |
| `reason` | Motivo da transação |
| `ref_id`, `ref_table` | Referência ao item consumido |
| `subscription_id` | FK para brand_subscriptions |

**Fluxo de Créditos:**
1. No início do ciclo, admin ou automação adiciona créditos (`delta > 0`)
2. A cada conteúdo gerado/aprovado, consome 1 crédito do tipo apropriado (`delta = -1`)
3. Saldo atual = `SUM(delta)` filtrado por `cycle_key` do mês atual
4. Se saldo = 0, geração é bloqueada

### 4.6 Sistema de Créditos para Criadores

**Tabela `influencer_credits_ledger`:**
Controle de créditos por influenciador do criador, com ciclo semanal.

**Tabela `influencer_weekly_slots`:**
Slots semanais disponíveis por tipo de conteúdo.

### 4.7 Overrides e Exceções Comerciais

| Override | Tabela | Descrição |
|----------|--------|-----------|
| `agreed_monthly_price` | `brand_subscriptions` | Preço customizado por cliente |
| `revenue_share_percent` | `brand_subscriptions` | % customizado de revenue share |
| `extra_internal_assets` | `brand_subscriptions` | Créditos extras além do plano |
| `is_legacy` | `brand_subscriptions` | Plano antigo com regras especiais |
| `commercial_notes` | `brand_subscriptions` | Notas comerciais internas |

---

## 5. EXECUÇÃO E USO DOS CRIATIVOS

### 5.1 Fluxo Completo

```
Geração (automática/manual)
    ↓
Processamento Visual (visual-queue-worker)
    ↓
Validação de Identidade (Digital Twin Protocol, threshold 0.92)
    ↓
Aprovação (admin/owner manual OU auto-approved)
    ↓
Uso Final (download manual OU publicação automática)
```

### 5.2 Onde o Fluxo Termina Hoje

| Cenário | Término | Modo |
|---------|---------|------|
| **Cliente Marca (B2B) - Editorial** | Download manual no portal `/client` | Manual |
| **Cliente Marca (B2B) - Campanha** | Download/cópia no portal `/client` aba Campanhas | Manual |
| **Criador** | Visualização e download no `/account` | Manual |
| **Instagram conectado** | Publicação automática via API Graph | Automático |
| **Sem Instagram** | Download e postagem manual | Manual |
| **Anunciante B2C** | Visualização no fluxo de aprovação | Manual |

### 5.3 Integrações Externas Ativas

| Integração | Status | Uso | Dependência |
|------------|--------|-----|-------------|
| **Lovable AI** | ✅ Ativa (CORE) | Geração de imagens e texto | `LOVABLE_API_KEY` (automático) |
| **Instagram Graph API** | ⚠️ Ativa (frágil) | Publicação automática | `instagram_accounts` + OAuth |
| **ElevenLabs** | ✅ Ativa | Geração de áudio/voz para VideoShort | `ELEVENLABS_API_KEY` |
| **HeyGen** | ⚠️ Experimental | Geração de vídeos com avatar | `HEYGEN_API_KEY` |
| **Runway** | ⚠️ Experimental | Geração de vídeo adicional | `RUNWAY_API_KEY` |
| **MercadoPago** | 🔲 Mocked | Pagamentos B2B | Não ativo |

---

## 6. CLASSIFICAÇÃO DE ESTABILIDADE POR MÓDULO

### 🔴 CORE - NÃO PODE SER ALTERADO

| Módulo | Risco de Alteração | Motivo |
|--------|-------------------|--------|
| Fábrica de Conteúdo | ALTO | Clientes dependem diariamente, lógica complexa de 1745 linhas |
| Portal do Cliente (B2B) | ALTO | Interface de clientes pagantes, contratos enterprise |
| Sistema de Subscriptions | ALTO | Controla cobranças e acesso a features |
| Account Home (Criador) | ALTO | Dashboard principal de criadores com carteira |
| Campanhas Internas | ALTO | Clientes usam para gerar artes, envolve créditos |
| Carteira do Usuário | ALTO | Envolve dinheiro real (centavos) |
| Visual Factory Worker | ALTO | Pipeline de imagem usado por todos os fluxos |

### 🟢 ESTÁVEL - PODE SER ESTENDIDO COM CUIDADO

| Módulo | Extensão Segura |
|--------|-----------------|
| Wizard de Criação | Bem isolado, pode adicionar steps sem impacto |
| Scheduler | Funciona bem, pode melhorar UX |
| Diagnostics | Pode adicionar mais tabs de diagnóstico |
| Persona Engine | Estável, pode adicionar campos |
| Waitlist | Isolado, sem dependências |
| Settings | Pode adicionar seções |

### 🟡 FRÁGIL - QUALQUER MUDANÇA PODE QUEBRAR

| Módulo | Problema |
|--------|----------|
| **Video Engine** | Pipeline complexo com HeyGen + ElevenLabs + Runway, múltiplas dependências externas, custos altos |
| **Instagram Publisher** | Depende de API externa instável, OAuth complexo, rate limits |
| **generate-content** | Edge function de 1745 linhas, lógica densa, regras específicas por influenciador |

### ⚪ EXPERIMENTAL

| Módulo | Status |
|--------|--------|
| ORA (Angélica) | Sistema específico para uma influenciadora, regras únicas |
| Brand Portal (Legacy) | Substituído pelo Portal do Cliente, mantido por compatibilidade |
| Demo Mode | Usado para apresentações, dados mockados |
| HeyGen Integration | Não estável em produção |

---

## 7. TABELAS DO BANCO DE DADOS (61 tabelas)

### Core

| Tabela | Descrição |
|--------|-----------|
| `influencers` | Influenciadores virtuais |
| `personas` | Personas dos influenciadores |
| `content_items` | Conteúdos gerados |
| `campaigns` | Campanhas (B2C, internas, brand) |

### Auth & Users

| Tabela | Descrição |
|--------|-----------|
| `profiles` | Perfis de usuários |
| `user_roles` | Roles dos usuários (admin, creator, advertiser) |
| `auth_sessions` | Sessões administrativas customizadas |
| `access_control` | Controle de acesso por senha |

### B2B / Brand Clients

| Tabela | Descrição |
|--------|-----------|
| `brand_clients` | Clientes marca |
| `brand_plans` | Planos disponíveis |
| `brand_subscriptions` | Assinaturas ativas |
| `brand_credits_ledger` | Ledger de créditos |
| `brand_users` | Usuários de marca (legacy) |
| `brands` | Marcas (legacy) |

### Campanhas

| Tabela | Descrição |
|--------|-----------|
| `campaign_assets` | Assets gerados para campanhas |
| `campaign_asset_influencers` | Junction table para collabs |
| `campaign_influencers` | Influenciadores em campanhas B2C |
| `campaign_metrics` | Métricas de campanhas |
| `campaign_wallet_transactions` | Transações de carteira de campanha |

### Financeiro

| Tabela | Descrição |
|--------|-----------|
| `user_wallets` | Carteiras dos criadores |
| `wallet_transactions` | Transações de carteira |
| `owner_earnings` | Ganhos dos donos de influenciadores |
| `b2c_credit_transactions` | Transações de crédito B2C |

### Subscriptions & Créditos

| Tabela | Descrição |
|--------|-----------|
| `subscription_plans` | Planos para criadores |
| `influencer_subscriptions` | Assinaturas por influenciador |
| `influencer_credits_ledger` | Créditos por influenciador |
| `influencer_weekly_slots` | Slots semanais |
| `influencer_content_schedule` | Agendamento de conteúdo |

### Visual & Identity

| Tabela | Descrição |
|--------|-----------|
| `visual_jobs` | Fila de geração de imagens |
| `identity_similarity_audit` | Auditoria de similaridade facial |
| `influencer_creative_memory` | Memória criativa anti-repetição |
| `content_generation_audits` | Auditoria detalhada de geração |

### Video

| Tabela | Descrição |
|--------|-----------|
| `video_jobs` | Fila de geração de vídeos |
| `heygen_assets` | Assets HeyGen |
| `heygen_jobs` | Jobs HeyGen |
| `heygen_profiles` | Perfis HeyGen |
| `heygen_prompts_global` | Prompts globais HeyGen |
| `influencer_voice_profiles` | Perfis de voz |

### Instagram & Publicação

| Tabela | Descrição |
|--------|-----------|
| `instagram_accounts` | Contas Instagram conectadas |
| `instagram_api_capabilities` | Capacidades da API |
| `publish_jobs` | Fila de publicação |
| `platform_connections` | Conexões com plataformas |

### Métricas & Simulação

| Tabela | Descrição |
|--------|-----------|
| `influencer_metrics_current` | Métricas atuais (view) |
| `influencer_metrics_sim` | Métricas simuladas |
| `influencer_simulated_metrics` | Simulação de métricas |
| `influencer_pricing` | Preços por influenciador |

### Interação & Comportamento

| Tabela | Descrição |
|--------|-----------|
| `interaction_history` | Histórico de interações |
| `interaction_intents` | Intenções de interação |
| `interaction_rules` | Regras de interação |
| `follower_memory` | Memória de seguidores |
| `content_decision_rules` | Regras de decisão de conteúdo |
| `safety_rules` | Regras de segurança |

### Sistema

| Tabela | Descrição |
|--------|-----------|
| `settings` | Configurações globais |
| `activity_logs` | Logs de atividade |
| `diagnostics_runs` | Execuções de diagnóstico |
| `waiting_list` | Lista de espera |
| `angelica_daily_outbox` | Outbox da Angélica |
| `angelica_system_identity` | Identidade do sistema Angélica |
| `influencer_credentials` | Credenciais de influenciadores (encriptadas) |
| `user_assets_summary` | Resumo de assets por usuário |

---

## 8. EDGE FUNCTIONS (74 funções)

### Críticas (CORE - não modificar sem análise de impacto)

| Function | Linhas | Função |
|----------|--------|--------|
| `generate-content` | 1745 | Geração de conteúdo com persona, anti-repetição, identidade |
| `generate-internal-campaign-preview` | 936 | Preview de campanhas internas com validação facial |
| `visual-queue-worker` | - | Processamento de fila de imagens |
| `approve-internal-campaign-asset` | - | Aprovação de assets com consumo de crédito |
| `daily-master-runner` | - | Execução diária automática |
| `auth-gate` | - | Autenticação administrativa |

### Geração

| Function | Função |
|----------|--------|
| `generate-persona` | Gera persona com IA |
| `generate-profile-photo` | Gera foto de perfil |
| `generate-visual-identity` | Gera identidade visual |
| `generate-content-plan` | Gera plano de conteúdo |
| `generate-content-schedule` | Gera agendamento |
| `generate-campaign` | Gera campanha B2C |
| `generate-reel-video` | Gera vídeo reel |
| `generate-reel-with-voice` | Gera reel com voz |
| `generate-video-short` | Gera vídeo curto |
| `generate-user-influencer-persona` | Gera persona para criador |
| `generate-intent` | Gera intenção de interação |
| `build-identity-pack` | Constrói identity pack |

### Administração

| Function | Função |
|----------|--------|
| `admin-influencers` | CRUD de influenciadores |
| `admin-users` | CRUD de usuários |
| `admin-create-user` | Cria usuário |
| `admin-delete-user` | Deleta usuário (24 tabelas) |
| `admin-personas` | Gerencia personas |
| `admin-waitlist` | Gerencia waitlist |
| `admin-assign-owner` | Atribui proprietário |
| `admin-update-influencer-status` | Atualiza status |
| `admin-update-influencer-visibility` | Atualiza visibilidade |
| `admin-save-voice-profile` | Salva perfil de voz |
| `admin-add-brand-credits` | Adiciona créditos de marca |

### B2B / Marca

| Function | Função |
|----------|--------|
| `create-brand-client-user` | Cria usuário de cliente marca |
| `create-brand-user` | Cria usuário de marca (legacy) |
| `delete-brand-client` | Deleta cliente marca |
| `grant-brand-credits` | Concede créditos |
| `approve-campaign` | Aprova campanha |
| `approve-internal-campaign-asset` | Aprova asset de campanha |
| `process-scheduled-delivery` | Processa entrega agendada |

### Subscriptions & Créditos

| Function | Função |
|----------|--------|
| `activate-influencer-subscription` | Ativa assinatura |
| `backfill-influencer-subscriptions` | Backfill de assinaturas |
| `check-content-generation-eligibility` | Verifica elegibilidade |
| `consume-content-credit` | Consome crédito |
| `get-integration-credits` | Consulta créditos de integração |
| `grant-influencer-bonus` | Concede bônus |
| `grant-influencer-credits` | Concede créditos |
| `simulate-payment-success` | Simula pagamento |

### Video & Voz

| Function | Função |
|----------|--------|
| `elevenlabs-create-voice` | Cria voz no ElevenLabs |
| `elevenlabs-tts` | Text-to-Speech |
| `elevenlabs-voices` | Lista vozes disponíveis |
| `heygen-*` (8 funções) | Pipeline HeyGen completo |
| `merge-video-audio` | Merge de vídeo + áudio |

### Instagram

| Function | Função |
|----------|--------|
| `instagram-oauth-start` | Inicia OAuth |
| `instagram-oauth-callback` | Callback OAuth |
| `instagram-publisher-worker` | Worker de publicação |
| `instagram-test-connection` | Testa conexão |

### Automação & Jobs

| Function | Função |
|----------|--------|
| `daily-runner` | Runner diário |
| `daily-master-runner` | Master runner |
| `auto-schedule` | Agendamento automático |
| `angelica-daily-job` | Job diário da Angélica |
| `birthday-content-runner` | Conteúdo de aniversário |
| `process-visual-queue` | Processa fila visual |
| `visual-backfill` | Backfill de visuais |
| `visual-queue-watchdog` | Watchdog da fila |
| `b2c-campaign-rollout` | Rollout de campanha B2C |
| `regenerate-texts-batch` | Regeneração em lote |

### Utilitários & Testes

| Function | Função |
|----------|--------|
| `seed-demo-users` | Dados demo |
| `seed-sim-metrics` | Métricas simuladas |
| `seed-test-brand-client` | Cliente teste |
| `tick-sim-metrics` | Tick de métricas |
| `test-heygen-pipeline` | Teste HeyGen |
| `test-video-pipeline` | Teste vídeo |

---

## 9. AUTENTICAÇÃO E SEGURANÇA

### 9.1 Sistemas de Autenticação

| Sistema | Uso | Mecanismo |
|---------|-----|-----------|
| **Supabase Auth** | Criadores, Anunciantes, Clientes Marca | Email/senha via Supabase |
| **auth_sessions** | Administradores | Token hash SHA-256 + salt customizado |
| **BrandClientAuth** | Portal do Cliente | Supabase Auth + vinculação com brand_clients |
| **CreatorAuth** | Portal do Criador | Supabase Auth + vinculação com user_roles |

### 9.2 Modelo de Segurança

| Camada | Descrição |
|--------|-----------|
| **RLS (Row Level Security)** | Ativo na maioria das tabelas para Supabase Auth |
| **Edge Functions + service_role** | Bypass de RLS para operações administrativas |
| **Session Token Validation** | Hash SHA-256 com salt `ai-influencer-os-salt` para admin |
| **B2B Hybrid** | RLS para portal + public SELECT para admin dashboard |

---

## 10. PONTOS SEGUROS DE EXTENSÃO

| Área | Tipo de Extensão | Risco |
|------|-----------------|-------|
| **Novos nichos** | Adicionar em `lib/niches.ts` | BAIXO |
| **Novos campos de persona** | Adicionar coluna + UI | BAIXO |
| **Novos tipos de crédito** | Adicionar ao enum `brand_credit_type` | MÉDIO |
| **Novas tabs no AccountHome** | Criar componente isolado | BAIXO |
| **Novas tabs no ClientDashboard** | Criar componente isolado | BAIXO |
| **Novas tabs em Diagnostics** | Criar componente isolado | BAIXO |
| **Novas edge functions** | Criar função separada | BAIXO |
| **Novo formato de conteúdo** | Alterar enum + generate-content | ALTO |
| **Nova integração externa** | Edge function + secrets | MÉDIO |
| **Alterar pipeline visual** | Alterar visual-queue-worker | ALTO |
| **Alterar lógica de créditos** | Alterar ledger + hooks | ALTO |

---

## 11. AUTOMAÇÃO E SCHEDULES

| Job | Frequência | Horário (UTC) | Função |
|-----|-----------|---------------|--------|
| `daily-master-runner` | Diário | 09:00 (06:00 BRT) | Gera conteúdo para influenciadores ativos |
| `angelica-daily-job` | Diário | 10:00 (07:00 BRT) | Sincroniza conteúdo ORA |
| `visual-queue-worker` | A cada 2 min | Contínuo | Processa fila de geração de imagens |
| `visual-queue-watchdog` | Periódico | - | Monitora fila parada |
| `birthday-content-runner` | Diário | - | Gera conteúdo de aniversário |
| `tick-sim-metrics` | Periódico | - | Atualiza métricas simuladas |

---

*Documento gerado automaticamente em 2026-02-07. Nenhuma alteração foi feita no sistema.*
