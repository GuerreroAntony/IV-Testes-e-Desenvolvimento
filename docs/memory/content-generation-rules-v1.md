# Memory: content-generation-rules-v1
Updated: 2026-01-25

## Overview

**IMPORTANT (2026-01-25): Identity Pack REMOVED for new influencers.**
- Variations are no longer generated or required
- Only anchor photo is used for content generation
- Similarity validation happens during each content generation (not upfront)

The content generation system uses a two-tier architecture for variation and originality rules:

### 1. Global Rules (All Influencers + Campaigns)

File: `supabase/functions/_shared/influencer-content-rules.ts`

**Anti-Repetition Memory Window:**
- Recent topics: Last 10 topics shown in prompt (expanded from 5)
- Raw memory fetch: Last 20 topics for broader context

**Visual Anti-Repetition:**
- No consecutive repetition of: framing, camera angle, setting, pose, expression
- Mandatory alternation between: close/medium/wide shots, indoor/outdoor, neutral/contextual backgrounds
- Absolute prohibition: NO text in images, NO social media UI elements
- Eyes must be NATURALLY relaxed and open — never closed, half-closed, or wide-open/startled

**Text Anti-Repetition:**
- No consecutive repetition of: opening structure, closing type, emotional tone
- Vary thematic axes across content (25 options available: presença, silêncio, escolha, etc.)
- Text must sound like a real human, not AI

**Application Points:**
- `generate-content` edge function: Global rules + memory constraints injected into system prompt for ALL influencers
- `process-visual-queue` edge function: Global visual rules + memory constraints applied to ALL visual generation
- Campaign content: Additional brand integration rules applied on top

### 2. Creative Memory System

Table: `influencer_creative_memory`
- `body_direction`: frente, esquerda, direita, tres_quartos
- `framing_type`: close, meio_corpo, ambiente
- `dominant_emotion`: confiante, acolhedor, inspirador, etc.
- `text_structure`: afirmacao, pergunta, mini_historia, etc.

**Memory Flow:**
1. Before generation: fetch last 5 entries for the influencer (expanded from 3)
2. Build constraints: block recently used elements
3. Inject into prompt: "PROIBIDO enquadramento: close" etc.
4. After generation: save new metadata to memory table
5. Cleanup: keep only last 5 entries per influencer

**Visual Anti-Repetition (visual-queue-worker):**
1. Fetch last 5 creative memory entries
2. Build visual constraints (blocked framings, directions, expressions)
3. Inject variation directives into image generation prompt
4. Suggest alternative framing/angles not recently used

### 3. Influencer-Specific Overrides

File: `supabase/functions/_shared/angelica-content-rules.ts`

**Angélica-Specific:**
- Forbidden metaphors: curves, straight lines, paths, journeys, geometric metaphors
- Extended topic keyword blocking: "linha reta", "curvas", "jornada", "caminho", "trilha", "estrada", "percurso", "trajetória"
- Automatic detection: System scans recent 20 topics for forbidden keywords and warns AI
- Forbidden patterns: specific verbal tics like "sabe aquele momento", "você já parou pra pensar"
- Persona: spiritual without being religious, no Bible verses, secular counselor
- Visual style: serene, welcoming expression, soft lighting, peaceful environments
- CTA: MUST be a contextual question related to the theme (never generic)

### Architecture Flow

```
1. Fetch Creative Memory (last 3 content items)
   ↓
2. Build Constraints (block recent framings/emotions/structures)
   ↓
3. Apply Global Rules (influencer-content-rules.ts)
   ↓ Applied to ALL influencers
4. Check for Influencer Override (isAngelicaInfluencer, etc.)
   ↓ If match found
5. Apply Override ON TOP of global rules
   ↓
6. Final Prompt = Global + Memory Constraints + Override
   ↓
7. Generate Content
   ↓
8. Extract & Save Metadata to Creative Memory
```

### Key Functions

- `buildGlobalContentRulesPrompt(constraints?)`: Returns global rules for system prompts
- `buildGlobalConstraints(memory)`: Builds anti-repetition constraints from recent content
- `enhanceVisualPromptGlobal(prompt, constraints)`: Adds global visual variation rules with memory blocks
- `buildAngelicaOverridePrompt()`: Returns Angélica-specific override section
- `enhanceVisualPromptForAngelica(prompt)`: Adds Angélica visual style
- `isAngelicaInfluencer(name, handle)`: Detects if influencer is Angélica
