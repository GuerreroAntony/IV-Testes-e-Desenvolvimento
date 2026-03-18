# Memory: ux/client-portal-content-delivery-abstraction-v1
Updated: 2026-02-03

## Overview

O portal do cliente foi atualizado para abstrair completamente a linguagem de "créditos" para "conteúdos/entregas". O cliente nunca vê a palavra "crédito" - apenas vê entregas concretas de conteúdo.

## Substituições de Linguagem

### Terminologia Substituída (TODA a área do cliente)

| Antes | Depois |
|-------|--------|
| Créditos | Conteúdos |
| Créditos disponíveis | Conteúdos restantes neste ciclo |
| Créditos consumidos | Conteúdos entregues |
| Saldo de créditos | Entregas pendentes |
| Consome 1 crédito | Conta como 1 conteúdo |
| Movimentações de Créditos | Histórico de Entregas |

### Campanhas Internas

| Antes | Depois |
|-------|--------|
| X créditos | X campanhas restantes |
| Sem créditos disponíveis | Todas as campanhas foram utilizadas |

## Componentes Atualizados

### 1. ContentDeliveryCard (NOVO)
- Localização: `src/components/client/ContentDeliveryCard.tsx`
- Substitui o card de "Créditos Disponíveis"
- Exibe: Posts restantes, Stories restantes, Vídeos restantes, Campanhas restantes
- Mostra barra de progresso visual para cada tipo
- Formato: "X restantes de Y" (não apenas números)

### 2. ClientDashboard
- Removeu todas as referências a "créditos"
- Usa `ContentDeliveryCard` em vez do card manual
- Tab "Movimentações" → "Histórico"
- Texto "Movimentações de Créditos" → "Histórico de Entregas"

### 3. InfluencerSummaryCard
- Agora busca `useInfluencerSubscription` e `useInfluencerCreditBalances`
- Exibe entregas restantes por tipo (Posts, Vídeos)
- Mostra nome do plano do influenciador
- Progresso visual por tipo de conteúdo

### 4. CampaignContentTab
- "X créditos" → "X campanhas restantes"
- Mensagem de limite atingido atualizada

## Lógica de Exibição

```
Conteúdos do Ciclo:
┌─────────────────────────────────────┐
│ Posts     [████████░░] 8 restantes  │
│           de 12 - 4 conteúdos entregues │
│                                     │
│ Vídeos    [██░░░░░░░░] 2 restantes  │
│           de 10 - 8 conteúdos entregues │
│                                     │
│ Campanhas [██████░░░░] 25 restantes │
│           de 30 - 5 campanhas entregues │
└─────────────────────────────────────┘
```

## Cálculo de "Entregues"

```typescript
// O backend mantém CRÉDITOS internamente
// A UI calcula ENTREGAS como: limite_plano - créditos_restantes
const entregues = planLimits[tipo] - creditBalance[tipo];
const restantes = creditBalance[tipo];
```

## Integração com Sistema de Planos por Influenciador

O `InfluencerSummaryCard` agora usa:
- `useInfluencerSubscription(influencerId)` - dados do plano
- `useInfluencerCreditBalances(influencerId)` - saldos de créditos

Isso permite exibir entregas específicas por influenciador quando múltiplos influenciadores estão vinculados ao mesmo cliente.

## Restrições Mantidas

- Backend continua usando "créditos" internamente
- Tabelas `brand_credits_ledger` e `influencer_credits_ledger` inalteradas
- Edge functions usam terminology de créditos
- Apenas a camada de apresentação (UI) foi alterada
