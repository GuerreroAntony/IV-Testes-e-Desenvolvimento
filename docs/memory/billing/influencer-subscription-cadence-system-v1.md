# Memory: billing/influencer-subscription-cadence-system-v1
Updated: 2026-02-03

## Overview

Implementação do sistema de planos por influenciador com cadência semanal. Cada influenciador possui seu próprio plano, créditos e controle de slots semanais.

## Arquitetura de Dados

### Tabelas Criadas

1. **influencer_subscriptions** - Vincula influenciador a um plano
   - `influencer_id` (unique) - Um influenciador = uma assinatura
   - `plan_id` - Referência ao brand_plans
   - `brand_client_id` - Cliente B2B opcional (para rastreamento)
   - `agreed_monthly_price` - Override de preço
   - `cycle_start`, `cycle_end` - Período do ciclo (30 dias)
   - `weekly_posts_limit`, `weekly_stories_limit`, `weekly_videos_limit` - Cadência semanal
   - `status` - active, grace, suspended, cancelled

2. **influencer_credits_ledger** - Histórico de créditos por influenciador
   - `credit_type` - static_post, story, video
   - `delta` - Positivo = grant, negativo = consumo
   - `cycle_key` - YYYY-MM
   - `origin` - manual, plan_grant, content_factory, refund, adjustment
   - `ref_table`, `ref_id` - Referência ao content_item gerado

3. **influencer_weekly_slots** - Controle de slots semanais
   - `week_key` - YYYY-WW (ISO week)
   - `posts_used`, `posts_limit` - Controle de posts na semana
   - `stories_used`, `stories_limit` - Controle de stories
   - `videos_used`, `videos_limit` - Controle de vídeos

### Funções DB Criadas

1. `get_influencer_credit_balance(influencer_id, credit_type, cycle_key)` - Saldo de créditos
2. `check_weekly_slot_available(influencer_id, content_type)` - Verifica slot disponível
3. `consume_weekly_slot(influencer_id, content_type)` - Consome slot semanal

## Edge Functions

1. **check-content-generation-eligibility** - Verifica elegibilidade
   - Plano ativo
   - Crédito disponível
   - Slot semanal disponível

2. **consume-content-credit** - Consome crédito após geração
   - Debita 1 crédito do ledger
   - Incrementa slot semanal

3. **grant-influencer-credits** - Concede créditos do plano
   - Chamado na ativação/renovação
   - Cria entradas positivas no ledger

4. **activate-influencer-subscription** - Ativa/renova assinatura
   - Upsert na tabela de subscriptions
   - Calcula ciclo (hoje + 30 dias)
   - Concede créditos do plano
   - Atualiza campos legacy na tabela influencers

## Fluxo de Geração de Conteúdo

```
1. generate-content recebe request
   ↓
2. Verifica influencer_subscriptions
   - Status = active?
   - Ciclo não expirado?
   ↓
3. Verifica créditos (get_influencer_credit_balance)
   - Saldo > 0?
   ↓
4. Verifica slot semanal (check_weekly_slot_available)
   - Limite não atingido?
   ↓
5. Gera conteúdo (AI)
   ↓
6. Salva content_item
   ↓
7. Consome crédito (influencer_credits_ledger -1)
   ↓
8. Consome slot semanal (consume_weekly_slot)
```

## Códigos de Bloqueio

- `SUBSCRIPTION_NOT_ACTIVE` (402) - Plano não ativo
- `CYCLE_EXPIRED` (402) - Ciclo expirado
- `NO_CREDITS` (402) - Sem créditos disponíveis
- `WEEKLY_LIMIT_REACHED` (429) - Limite semanal atingido

## Compatibilidade Legacy

- Mantém suporte ao sistema antigo (influencers.subscription_status, subscription_valid_until)
- Se não houver registro em influencer_subscriptions, usa verificação legacy
- activate-influencer-subscription atualiza ambos os sistemas

## Planos Oficiais (Distribuição Mensal)

### Foto/Imagem
| Plano | Posts/mês | Stories/mês | Vídeos/mês |
|-------|-----------|-------------|------------|
| Starter Foto | 12 | 12 | 0 |
| Growth Foto | 20 | 20 | 0 |
| Pro Foto | 30 | 30 | 0 |

### Vídeo
| Plano | Posts/mês | Stories/mês | Vídeos/mês |
|-------|-----------|-------------|------------|
| Starter Vídeo | 0 | 0 | 10 |
| Growth Vídeo | 0 | 0 | 20 |
| Pro Vídeo | 0 | 0 | 30 |

### Pacotes Completos (Soma dos dois tipos)
| Plano | Posts/mês | Stories/mês | Vídeos/mês |
|-------|-----------|-------------|------------|
| Starter Full | 12 | 12 | 10 |
| Growth Full | 20 | 20 | 20 |
| Pro Full | 30 | 30 | 30 |

## Cadência de Distribuição

Baseado no total mensal:
- 12/mês → 3/semana (Seg, Qua, Sex às 19:00 BRT)
- 20/mês → 5/semana (Seg-Sex às 19:00 BRT)
- 30/mês → 7/semana (Todos os dias às 19:00 BRT)

Stories: 17:00 BRT
Vídeos: 20:00 BRT

## Campanhas Internas

**IMPORTANTE**: Campanhas internas são créditos do CLIENTE (brand_client), não do influenciador.
- Armazenados em: `brand_credits_ledger.credit_type = 'internal_asset'`
- Podem ser usadas com qualquer influenciador da marca
- Suportam Collab (2+ influencers na mesma peça)
- Cada peça aprovada consome 1 crédito do cliente

## Hooks React

- `useInfluencerSubscription(influencerId)` - Dados da assinatura
- `useInfluencerCreditBalances(influencerId)` - Saldos de créditos (posts, stories, videos)
- `useInfluencerContentBalances(influencerId, brandClientId)` - Saldos incluindo internal_asset do cliente
- `useInfluencerWeeklySlots(influencerId)` - Slots semanais
- `useActivateInfluencerSubscription()` - Mutation para ativar plano
- `useCheckContentEligibility()` - Verificar elegibilidade
- `useConsumeContentCredit()` - Consumir crédito manualmente
