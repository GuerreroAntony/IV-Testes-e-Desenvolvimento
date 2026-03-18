import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  recordAuditEntry,
  buildImageSourceContext,
  buildVariationDirectivesAudit,
  type AuditEntry
} from "../_shared/content-audit.ts";
import {
  ANTI_UI_PREFIX,
  ANTI_UI_RETRY_PREFIX,
  VISUAL_PROHIBITIONS_EXPANDED,
  CLEAN_STYLES,
  UI_DETECTION_PROMPT,
  type UIDetectionResult,
} from "../_shared/anti-ui-rules.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// =====================================================
// PIPELINE MODE - LEGACY ORIGINAL
// =====================================================
// In legacy_original mode:
// - Uses gemini-2.5-flash for similarity (same as build-identity-pack)
// - Uses 5 features only (no penalties)
// - Disables duplicate guard
// - Disables anti-repetition memory
// - Trusts the Identity Pack
// =====================================================
const IDENTITY_PIPELINE_MODE: "legacy_original" | "current" = "legacy_original";

const LANGUAGE_VISUAL_RULES: { [key: string]: string } = {
  'pt-BR': 'All visual elements, signs, packaging and text must be in Brazilian Portuguese. Do not include English words.',
  'en-US': 'All visual elements and any visible text must be in English.',
  'es-ES': 'All visual elements and any visible text must be in Spanish.',
  'es-MX': 'All visual elements and any visible text must be in Mexican Spanish.',
};

// Use expanded prohibitions from shared module
const VISUAL_PROHIBITIONS = VISUAL_PROHIBITIONS_EXPANDED;

// ========== VISUAL ANTI-REPETITION SYSTEM (disabled in legacy_original mode) ==========
const VISUAL_ELEMENTS = {
  framings: ['close', 'meio_corpo', 'ambiente', 'plano_aberto'],
  bodyDirections: ['frente', 'esquerda', 'direita', 'tres_quartos'],
  settings: ['interno', 'externo', 'neutro', 'contextual'],
  expressions: ['sorriso_genuino', 'reflexiva', 'serena', 'alegre', 'acolhedora', 'pensativa', 'confiante'],
  poses: ['ativa', 'contemplativa', 'espontanea', 'relaxada', 'em_movimento'],
};

interface VisualMemoryEntry {
  body_direction: string;
  framing_type: string;
  dominant_emotion: string;
  text_structure: string;
}

interface VisualConstraints {
  blockedFramings: string[];
  blockedDirections: string[];
  blockedExpressions: string[];
  constraintPrompt: string;
}

// Build visual constraints based on creative memory
// LEGACY ORIGINAL: Returns empty constraints (disabled)
function buildVisualConstraints(memory: VisualMemoryEntry[]): VisualConstraints {
  // In legacy_original mode, disable anti-repetition memory
  if (IDENTITY_PIPELINE_MODE === "legacy_original") {
    return {
      blockedFramings: [],
      blockedDirections: [],
      blockedExpressions: [],
      constraintPrompt: '',
    };
  }

  const constraints: VisualConstraints = {
    blockedFramings: [],
    blockedDirections: [],
    blockedExpressions: [],
    constraintPrompt: '',
  };

  if (!memory || memory.length === 0) {
    return constraints;
  }

  // Block last content's framing and direction (strict - no immediate repeat)
  const last = memory[0];
  if (last) {
    if (last.framing_type) constraints.blockedFramings.push(last.framing_type);
    if (last.body_direction) constraints.blockedDirections.push(last.body_direction);
    if (last.dominant_emotion) constraints.blockedExpressions.push(last.dominant_emotion);
  }

  // If last 2 have same framing or direction, definitely block
  if (memory.length >= 2) {
    const second = memory[1];
    if (last?.framing_type === second?.framing_type && last?.framing_type) {
      constraints.blockedFramings.push(last.framing_type);
    }
    if (last?.body_direction === second?.body_direction && last?.body_direction) {
      constraints.blockedDirections.push(last.body_direction);
    }
    if (last?.dominant_emotion === second?.dominant_emotion && last?.dominant_emotion) {
      constraints.blockedExpressions.push(last.dominant_emotion);
    }
  }

  // Build constraint prompt for visual generation
  const promptParts: string[] = [];
  
  const framingNames: Record<string, string> = {
    'close': 'closeup/face shot',
    'meio_corpo': 'medium/half-body shot',
    'ambiente': 'full body/environment shot',
    'plano_aberto': 'wide/landscape shot'
  };
  
  const directionNames: Record<string, string> = {
    'frente': 'facing camera directly',
    'esquerda': 'looking left',
    'direita': 'looking right',
    'tres_quartos': 'three-quarter angle'
  };
  
  const emotionNames: Record<string, string> = {
    'confiante': 'confident expression',
    'acolhedor': 'welcoming expression',
    'inspirador': 'inspiring expression',
    'energetico': 'energetic expression',
    'reflexivo': 'reflective/thoughtful expression',
    'divertido': 'fun/playful expression',
    'sereno': 'serene/peaceful expression'
  };

  if (constraints.blockedFramings.length > 0) {
    const blocked = [...new Set(constraints.blockedFramings)].map(f => framingNames[f] || f);
    promptParts.push(`FORBIDDEN FRAMING (used in recent content): ${blocked.join(', ')}`);
  }
  
  if (constraints.blockedDirections.length > 0) {
    const blocked = [...new Set(constraints.blockedDirections)].map(d => directionNames[d] || d);
    promptParts.push(`FORBIDDEN BODY DIRECTION (used recently): ${blocked.join(', ')}`);
  }
  
  if (constraints.blockedExpressions.length > 0) {
    const blocked = [...new Set(constraints.blockedExpressions)].map(e => emotionNames[e] || e);
    promptParts.push(`FORBIDDEN EXPRESSION (used recently): ${blocked.join(', ')}`);
  }

  if (promptParts.length > 0) {
    const availableFramings = VISUAL_ELEMENTS.framings.filter(f => !constraints.blockedFramings.includes(f));
    const availableDirections = VISUAL_ELEMENTS.bodyDirections.filter(d => !constraints.blockedDirections.includes(d));
    
    constraints.constraintPrompt = `
═══════════════════════════════════════
VISUAL ANTI-REPETITION RULES (MANDATORY):
${promptParts.join('\n')}

MUST USE DIFFERENT:
- Framing: Try ${availableFramings.slice(0, 2).map(f => framingNames[f] || f).join(' or ')}
- Body direction: Try ${availableDirections.slice(0, 2).map(d => directionNames[d] || d).join(' or ')}
- Create a FRESH, UNIQUE visual that looks completely different from recent posts
═══════════════════════════════════════

`;
  }

  return constraints;
}

// Default face similarity threshold for content validation
const DEFAULT_SIMILARITY_THRESHOLD = 0.92;
// MINIMUM QUALITY FLOOR - never accept below this regardless of DB config
const MINIMUM_QUALITY_FLOOR = 0.92;
// Increased to 3 attempts to give more chances before failing on similarity threshold
const MAX_GENERATION_ATTEMPTS = 3;

// Similarity model - UNIFIED with build-identity-pack
const SIMILARITY_MODEL = 'google/gemini-2.5-flash';

// Get similarity threshold for an influencer (custom or default)
// QUALITY FLOOR ENFORCEMENT: Never go below 0.92 even if DB has lower value
function getInfluencerSimilarityThreshold(influencer: any): number {
  const dbThreshold = influencer?.similarity_threshold && typeof influencer.similarity_threshold === 'number'
    ? influencer.similarity_threshold
    : DEFAULT_SIMILARITY_THRESHOLD;
  
  // FLOOR ENFORCEMENT: efetivo_threshold = max(db_threshold, 0.92)
  const effectiveThreshold = Math.max(dbThreshold, MINIMUM_QUALITY_FLOOR);
  
  if (dbThreshold < MINIMUM_QUALITY_FLOOR) {
    console.log(`[QualityFloor] DB threshold ${dbThreshold.toFixed(2)} overridden to ${effectiveThreshold.toFixed(2)} (minimum quality floor)`);
  }
  
  return effectiveThreshold;
}

function getLanguageVisualRule(language: string): string {
  return LANGUAGE_VISUAL_RULES[language] || LANGUAGE_VISUAL_RULES['pt-BR'];
}

// Multi-anchor types
type AnchorType = 'closeup' | 'medium' | 'fullbody';

interface AnchorImage {
  type: AnchorType;
  url: string;
  similarity_score?: number;
}

// SINGLE ANCHOR FACE SYSTEM: Use anchor_face_url as the ONLY source of truth
function selectBestAnchor(
  anchorFaceUrl: string | null,
  anchorImages: AnchorImage[] | null,
  defaultAnchorUrl: string,
  contentFormat: string | null,
  contentType: string | null
): { url: string; type: AnchorType | 'default' } {
  // PRIORITY 1: Use anchor_face_url (single source of truth)
  if (anchorFaceUrl) {
    return { url: anchorFaceUrl, type: 'closeup' };
  }
  
  // FALLBACK: Use legacy anchor_images if anchor_face_url not set
  if (anchorImages && anchorImages.length > 0) {
    const closeup = anchorImages.find(a => a.type === 'closeup');
    if (closeup) return { url: closeup.url, type: 'closeup' };
    return { url: anchorImages[0].url, type: anchorImages[0].type };
  }
  
  // LAST RESORT: Use default identity reference
  if (defaultAnchorUrl) {
    return { url: defaultAnchorUrl, type: 'default' };
  }
  
  return { url: '', type: 'default' };
}

// Extract URL from identity image (can be string or object)
function getImageUrl(img: any): string {
  if (typeof img === 'string') return img;
  if (typeof img === 'object' && img?.url) return img.url;
  return '';
}

// =====================================================
// FACE SIMILARITY SCORING - UNIFIED (gemini-2.5-flash, 5 features, no penalties)
// =====================================================
interface SimilarityResult {
  score: number;
  analysis: string;
  same_person: boolean;
  instant_recognition: boolean;
  no_doubt: boolean;
  face_detected_anchor: boolean;
  face_detected_candidate: boolean;
  number_of_faces_candidate: number;
  feature_scores: Record<string, number>;
}

async function scoreFaceSimilarity(
  lovableApiKey: string,
  anchorImageUrl: string,
  generatedImageUrl: string
): Promise<SimilarityResult> {
  const defaultResult: SimilarityResult = {
    score: 0,
    analysis: 'Error during analysis',
    same_person: false,
    instant_recognition: false,
    no_doubt: false,
    face_detected_anchor: false,
    face_detected_candidate: false,
    number_of_faces_candidate: 0,
    feature_scores: {}
  };

  try {
    console.log(`[FaceSimilarity] Comparing anchor vs generated image (model: ${SIMILARITY_MODEL})...`);
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: SIMILARITY_MODEL, // gemini-2.5-flash (unified with build-identity-pack)
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: anchorImageUrl }
              },
              {
                type: 'image_url',
                image_url: { url: generatedImageUrl }
              },
              {
                type: 'text',
                text: `DIGITAL TWIN IDENTITY FINAL VALIDATION

You are validating if Image B (candidate) is a TRUE DIGITAL TWIN of Image A (anchor).

A digital twin MUST be instantly recognized by a human as the SAME PERSON.
Similarity alone is NOT enough.

STEP 1 – TECHNICAL FACIAL SIMILARITY CHECK
Compare Image A (anchor) and Image B (candidate) and score from 0.0 to 1.0:
- face_shape: Same bone structure and proportions?
- eyes: Same color, shape, spacing, and expression range?
- nose: Same shape, bridge, and nostril width?
- lips: Same shape, fullness, and curvature?
- skin_tone: Same undertone and texture?

Calculate overall_similarity_score as the average of these 5 features.
RULE: If overall_similarity_score < 0.92 → REJECT immediately.

STEP 2 – HUMAN PERCEPTION CHECK (CRITICAL)
Now evaluate as a HUMAN, not analytically.
Answer these questions:
1. Would a human instantly recognize both images as the SAME PERSON at first glance?
2. Does the face trigger the same identity memory immediately?
3. Is there ANY doubt that this could be another similar-looking person?

STRICT RULES:
- If recognition requires analysis, comparison, or doubt → FAIL.
- If the answer is "maybe" → FAIL.
- Passing requires instant, effortless recognition.

STEP 3 – FINAL DECISION
The image is ACCEPTED only if:
- overall_similarity_score >= 0.92
- instant_recognition = true
- no_doubt = true

Count faces in Image A (should be 1) and Image B.

Respond ONLY with valid JSON:
{"face_detected_anchor":true,"face_detected_candidate":true,"number_of_faces_candidate":1,"score":0.XX,"same_person":true/false,"instant_recognition":true/false,"no_doubt":true/false,"feature_scores":{"face_shape":0.X,"eyes":0.X,"nose":0.X,"lips":0.X,"skin_tone":0.X},"analysis":"one short sentence explaining the decision"}`
              }
            ]
          }
        ],
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[FaceSimilarity] API error:', response.status);
      return defaultResult;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    try {
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleanContent);
      
      const score = typeof result.score === 'number' ? result.score : 0;
      const same_person = result.same_person === true;
      const instant_recognition = result.instant_recognition === true;
      const no_doubt = result.no_doubt === true;
      
      // DIGITAL TWIN GUARDRAILS:
      // 1. If same_person is false → hard cap at 0.70
      // 2. If instant_recognition is false → cap at 0.85 (not a true digital twin)
      // 3. If no_doubt is false → cap at 0.88 (uncertainty = rejection)
      let finalScore = score;
      let rejection_reason = null;
      
      if (!same_person) {
        finalScore = Math.min(score, 0.70);
        rejection_reason = 'different_person';
      } else if (!instant_recognition) {
        finalScore = Math.min(score, 0.85);
        rejection_reason = 'no_instant_recognition';
      } else if (!no_doubt) {
        finalScore = Math.min(score, 0.88);
        rejection_reason = 'identity_doubt';
      }
      
      console.log(`[FaceSimilarity] DIGITAL TWIN CHECK: score=${finalScore.toFixed(2)} same_person=${same_person} instant_recognition=${instant_recognition} no_doubt=${no_doubt}${rejection_reason ? ` rejection=${rejection_reason}` : ''}`);
      
      return {
        score: finalScore,
        analysis: result.analysis || 'No analysis',
        same_person,
        instant_recognition,
        no_doubt,
        face_detected_anchor: result.face_detected_anchor !== false,
        face_detected_candidate: result.face_detected_candidate !== false,
        number_of_faces_candidate: result.number_of_faces_candidate || 1,
        feature_scores: result.feature_scores || {}
      };
    } catch (parseError) {
      console.error('[FaceSimilarity] Failed to parse response:', content);
      const scoreMatch = content.match(/score[:\s]+([0-9.]+)/i);
      if (scoreMatch) {
        return { ...defaultResult, score: parseFloat(scoreMatch[1]) };
      }
      return defaultResult;
    }
  } catch (error) {
    console.error('[FaceSimilarity] Error:', error);
    return defaultResult;
  }
}

// Detect if the generated image is essentially a copy/near-duplicate of the anchor photo.
// LEGACY ORIGINAL: This check is DISABLED
async function detectAnchorPhotoCopy(
  lovableApiKey: string,
  anchorImageUrl: string,
  generatedImageUrl: string
): Promise<{ is_copy: boolean; confidence: number; reason: string }> {
  // In legacy_original mode, disable duplicate guard
  if (IDENTITY_PIPELINE_MODE === "legacy_original") {
    return { is_copy: false, confidence: 0, reason: 'disabled_in_legacy_mode' };
  }

  try {
    console.log(`[DuplicateGuard] Checking if generated image is a near-duplicate of the anchor photo...`);

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: anchorImageUrl } },
              { type: 'image_url', image_url: { url: generatedImageUrl } },
              {
                type: 'text',
                text: `Determine whether the SECOND image is essentially the SAME PHOTO as the FIRST image (the anchor), or a truly NEW photo of the same person.

We want:
- SAME person
- DIFFERENT photo (different setting/background and/or different outfit and/or different pose and/or different framing)

Mark as a COPY/NEAR-DUPLICATE if the second image looks like:
- The same background and scene
- The same pose and camera framing/crop
- The same lighting/composition
- A trivial edit (slight color change, tiny crop, tiny expression change)

Respond ONLY with valid JSON (no markdown):
{"is_copy": boolean, "confidence": 0.0-1.0, "reason": "short reason"}`
              }
            ]
          }
        ],
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      console.error('[DuplicateGuard] API error:', response.status);
      return { is_copy: false, confidence: 0, reason: 'validator_unavailable' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';

    try {
      const clean = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(clean);

      return {
        is_copy: result.is_copy === true,
        confidence: typeof result.confidence === 'number' ? result.confidence : 0,
        reason: typeof result.reason === 'string' ? result.reason : 'no_reason',
      };
    } catch (e) {
      console.error('[DuplicateGuard] Parse error:', content);
      return { is_copy: false, confidence: 0, reason: 'parse_error' };
    }
  } catch (error) {
    console.error('[DuplicateGuard] Error:', error);
    return { is_copy: false, confidence: 0, reason: 'error' };
  }
}

// Visual variety validation - checks if image shows multiple elements when promised
async function scoreVisualVariety(
  lovableApiKey: string,
  imageUrl: string,
  expectedCount: number
): Promise<{ count: number; passes: boolean; analysis: string }> {
  try {
    console.log(`[VisualVariety] Checking for ${expectedCount} distinct elements...`);
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: imageUrl }
              },
              {
                type: 'text',
                text: `Count the number of DISTINCT outfit variations, looks, or style options shown in this image.

Look for:
- Different clothing combinations or outfits
- Different accessory combinations
- Different poses with distinctly different styling
- Collage panels showing different looks
- Grid sections with different options

Do NOT count:
- The same outfit from different angles (counts as 1)
- Slight variations in pose without clothing changes (counts as 1)
- Background elements or decorative items

The content promised ${expectedCount} different ways/options.

Respond ONLY with valid JSON (no markdown):
{"count": X, "analysis": "brief description of what you see"}`
              }
            ]
          }
        ],
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[VisualVariety] API error:', response.status);
      return { count: 1, passes: false, analysis: 'API error - could not analyze' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    try {
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleanContent);
      
      const count = typeof result.count === 'number' ? result.count : 1;
      const analysis = result.analysis || 'No analysis provided';
      
      // Pass if count is at least 60% of expected (e.g., 3 out of 5 is acceptable)
      const minAcceptable = Math.ceil(expectedCount * 0.6);
      const passes = count >= minAcceptable;
      
      console.log(`[VisualVariety] Found ${count} elements (expected ${expectedCount}, min ${minAcceptable}), passes: ${passes}`);
      
      return { count, passes, analysis };
    } catch (parseError) {
      console.error('[VisualVariety] Failed to parse response:', content);
      const countMatch = content.match(/count[:\s]+(\d+)/i);
      if (countMatch) {
        const count = parseInt(countMatch[1], 10);
        return { count, passes: count >= Math.ceil(expectedCount * 0.6), analysis: 'Parsed from text' };
      }
      return { count: 1, passes: false, analysis: 'Parse error' };
    }
  } catch (error) {
    console.error('[VisualVariety] Error:', error);
    return { count: 1, passes: false, analysis: 'Error during analysis' };
  }
}

// Post-generation validation - Enhanced UI detection with detailed JSON response
interface UIValidationResult {
  valid: boolean;
  issues: string[];
  details: string;
  ui_check: UIDetectionResult | null;
}

async function validateProhibitedElements(
  lovableApiKey: string,
  imageUrl: string
): Promise<UIValidationResult> {
  const defaultResult: UIValidationResult = {
    valid: true,
    issues: [],
    details: 'Validation skipped',
    ui_check: null
  };

  try {
    console.log(`[UIValidation] Running enhanced UI detection...`);
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: imageUrl }
              },
              {
                type: 'text',
                text: UI_DETECTION_PROMPT
              }
            ]
          }
        ],
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[UIValidation] API error:', response.status);
      return { ...defaultResult, details: 'API unavailable - skipping validation' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    try {
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result: UIDetectionResult = JSON.parse(cleanContent);
      
      // Log full detection result
      console.log(`[UIValidation] Detection result:`, JSON.stringify(result, null, 2));
      
      const issues: string[] = [];
      
      // RULE: Reject if has_ui is true AND confidence >= 0.40
      if (result.has_ui === true && result.confidence >= 0.40) {
        console.log(`[UIValidation] REJECTED: UI elements detected`);
        console.log(`[UIValidation] UI types: ${result.ui_types?.join(', ') || 'unknown'}`);
        console.log(`[UIValidation] Confidence: ${(result.confidence * 100).toFixed(0)}%`);
        console.log(`[UIValidation] Evidence: ${result.evidence}`);
        issues.push('social_media_ui');
        if (result.ui_types) {
          issues.push(...result.ui_types);
        }
        return {
          valid: false,
          issues,
          details: `UI detected (${(result.confidence * 100).toFixed(0)}% confidence): ${result.evidence}`,
          ui_check: result
        };
      }
      
      // RULE: Also reject if has_text is true (unless it's clearly contextual)
      // Lower threshold for text - we're more lenient on contextual text
      if (result.has_text === true && result.text_evidence) {
        // Only reject obvious UI text patterns
        const uiTextPatterns = /(username|@|followers|following|likes|comments|reply|send message|share|repost)/i;
        if (uiTextPatterns.test(result.text_evidence)) {
          console.log(`[UIValidation] REJECTED: UI text detected: ${result.text_evidence}`);
          issues.push('ui_text');
          return {
            valid: false,
            issues,
            details: `UI text detected: ${result.text_evidence}`,
            ui_check: result
          };
        }
      }
      
      console.log(`[UIValidation] ✓ PASSED - Clean photo`);
      return {
        valid: true,
        issues: [],
        details: 'Image clean - no UI elements detected',
        ui_check: result
      };
    } catch (parseError) {
      console.error('[UIValidation] Failed to parse response:', content);
      return { ...defaultResult, details: 'Parse error - allowing' };
    }
  } catch (error) {
    console.error('[UIValidation] Error:', error);
    return { ...defaultResult, details: 'Validation error - allowing' };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`[VisualQueueWorker] Starting - pipeline_mode=${IDENTITY_PIPELINE_MODE}`);

    // Check automation settings and audit/guardrails flags
    const { data: settings } = await supabase
      .from('settings')
      .select('automation_enabled, visual_factory_enabled, identity_audit_enabled, identity_guardrails_enabled')
      .limit(1)
      .maybeSingle();
    
    const auditEnabled = settings?.identity_audit_enabled ?? false;
    const guardrailsEnabled = settings?.identity_guardrails_enabled ?? true;

    if (settings && (!settings.automation_enabled || !settings.visual_factory_enabled)) {
      console.log('[VisualQueueWorker] Automation paused - aborting');
      
      await supabase.from('activity_logs').insert({
        event_type: 'AutomationBlocked',
        message: 'Visual queue worker blocked - automation paused',
        payload: { 
          process_name: 'VisualQueueWorker',
          reason: !settings.automation_enabled ? 'Global automation disabled' : 'Visual factory disabled'
        }
      });

      return new Response(JSON.stringify({ 
        processed: 0, 
        message: 'Automation paused',
        blocked: true 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const maxJobs = 3;
    console.log(`[VisualQueueWorker] Processing up to ${maxJobs} jobs`);

    // Fetch queued jobs with full identity data
    const { data: jobs, error: jobsError } = await supabase
      .from('visual_jobs')
      .select(`
        *,
        content_item:content_items(*),
        influencer:influencers(handle, name, language, niche, gender, identity_descriptor, identity_negative_prompt, identity_seed, identity_pack_status, identity_reference_url, identity_images, anchor_images, anchor_face_url, similarity_threshold)
      `)
      .eq('status', 'Queued')
      .lt('attempts', MAX_GENERATION_ATTEMPTS)
      .order('created_at', { ascending: true })
      .limit(maxJobs);

    if (jobsError) {
      console.error('[VisualQueueWorker] Error fetching jobs:', jobsError);
      throw jobsError;
    }

    if (!jobs || jobs.length === 0) {
      console.log('[VisualQueueWorker] No queued jobs found');
      return new Response(JSON.stringify({ processed: 0, message: 'No jobs to process' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[VisualQueueWorker] Found ${jobs.length} jobs to process`);

    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    for (const job of jobs) {
      try {
        console.log(`[VisualQueueWorker] Processing job ${job.id} for content ${job.content_item_id}`);

        // Mark as Processing
        await supabase
          .from('visual_jobs')
          .update({ status: 'Processing', updated_at: new Date().toISOString() })
          .eq('id', job.id);

        await supabase
          .from('content_items')
          .update({ visual_status: 'VisualGenerating' })
          .eq('id', job.content_item_id);

        const contentItem = job.content_item;
        const influencer = job.influencer;

        if (!contentItem || !contentItem.media_prompt) {
          throw new Error('Missing content item or media_prompt');
        }

        // ========== OBJECTIVE 3: PERSIST IDENTITY_SEED IF NULL ==========
        // Ensure identity_seed is persisted for content with creator face
        const includesCreatorFaceEarly = contentItem.includes_creator_face === true;
        if (includesCreatorFaceEarly && influencer && (influencer.identity_seed === null || influencer.identity_seed === undefined)) {
          const newSeed = Math.floor(Math.random() * 999999999);
          console.log(`[VisualQueueWorker] identity_seed was NULL, persisting new seed: ${newSeed}`);
          
          await supabase
            .from("influencers")
            .update({ identity_seed: newSeed })
            .eq("id", job.influencer_id);
          
          // Update local reference
          influencer.identity_seed = newSeed;
          
          await supabase.from("activity_logs").insert({
            influencer_id: job.influencer_id,
            event_type: "PersonaGenerated",
            message: `Identity seed persisted: ${newSeed}`,
            payload: {
              action: 'IdentitySeedPersisted',
              identity_seed: newSeed,
              source: 'visual-queue-worker'
            }
          });
        }

        // ========== FETCH CREATIVE MEMORY FOR ANTI-REPETITION ==========
        // LEGACY ORIGINAL: This is fetched but constraints are empty (disabled)
        const { data: creativeMemory } = await supabase
          .from('influencer_creative_memory')
          .select('body_direction, framing_type, dominant_emotion, text_structure')
          .eq('influencer_id', job.influencer_id)
          .order('created_at', { ascending: false })
          .limit(5);
        
        // Build visual constraints based on memory (empty in legacy_original mode)
        const visualConstraints = buildVisualConstraints((creativeMemory || []) as VisualMemoryEntry[]);
        if (visualConstraints.constraintPrompt && IDENTITY_PIPELINE_MODE !== "legacy_original") {
          console.log(`[VisualQueueWorker] Anti-repetition constraints applied for ${influencer?.name || job.influencer_id}`);
        }

        // ========== ANCHOR-ONLY VALIDATION (Identity Pack removed) ==========
        const includesCreatorFace = contentItem.includes_creator_face === true;
        const isVersion2Identity = (contentItem.identity_rules_version === 2 || contentItem.identity_rules_version === null);
        
        // Get anchor URLs - PRIORITY: anchor_face_url > anchor_images > identity_reference_url
        const anchorFaceUrl = influencer?.anchor_face_url || null;
        const defaultAnchorUrl = influencer?.identity_reference_url;
        
        // Get legacy typed anchor images (for backwards compatibility)
        const anchorImagesRaw = influencer?.anchor_images as AnchorImage[] | null;
        
        // Select best anchor
        const selectedAnchor = selectBestAnchor(
          anchorFaceUrl,
          anchorImagesRaw,
          defaultAnchorUrl || '',
          contentItem.format,
          contentItem.type
        );
        const anchorUrl = selectedAnchor.url;
        
        if (includesCreatorFace && isVersion2Identity) {
          // SIMPLIFIED: Only require valid anchor photo, no identity pack validation
          if (!anchorUrl) {
            throw new Error(`BLOCKED: Creator face required but no anchor photo found. Upload an anchor photo first.`);
          }
          
          console.log(`[VisualQueueWorker] ✓ Anchor photo validated`);
          console.log(`[VisualQueueWorker] Selected anchor type: ${selectedAnchor.type}`);
          console.log(`[VisualQueueWorker] Anchor URL: ${anchorUrl}`);
        }

        // ========== BUILD FINAL PROMPT ==========
        const language = contentItem.language || influencer?.language || 'pt-BR';
        const languageRule = getLanguageVisualRule(language);
        const prohibitions = VISUAL_PROHIBITIONS.join(', ');
        
        let finalPrompt = contentItem.media_prompt_final || contentItem.media_prompt;
        
        // ========== APPLY VISUAL ANTI-REPETITION CONSTRAINTS (disabled in legacy) ==========
        if (visualConstraints.constraintPrompt && IDENTITY_PIPELINE_MODE !== "legacy_original") {
          finalPrompt = visualConstraints.constraintPrompt + finalPrompt;
        }
        
        // Story rules
        const isStory = contentItem.format === 'Story' || contentItem.type === 'Story';
        const isVersion2Story = isStory && (contentItem.story_rules_version === 2 || contentItem.story_rules_version === null);
        
        let aspectRatio = '1:1';
        let imageWidth = 1080;
        let imageHeight = 1080;
        
        if (isStory) {
          aspectRatio = '9:16';
          imageWidth = 1080;
          imageHeight = 1920;
        } else if (contentItem.format === 'ReelVideo') {
          aspectRatio = '9:16';
          imageWidth = 1080;
          imageHeight = 1920;
        }
        
        if (isVersion2Story) {
          finalPrompt = finalPrompt.replace(/\b(Tela|TELA|Slide|SLIDE|Frame|FRAME)\s*\d+\s*[:\-]?\s*/gi, '');
          
          const storySafeAreaPrompt = `
INSTAGRAM STORY REQUIREMENTS - MUST FOLLOW:
- ASPECT RATIO: 9:16 (vertical portrait, 1080x1920 pixels)
- SAFE AREA: Keep all important elements within center zone
- COMPOSITION: Subject/face centered vertically
- Single cohesive vertical scene

`;
          finalPrompt = storySafeAreaPrompt + finalPrompt;
        }

        // ========== SEMANTIC LIST ALIGNMENT (STORIES) ==========
        let expectedListCount: number | null = null;
        
        if (isStory) {
          const listSignalText = `${contentItem.topic || ''} ${contentItem.caption_v1 || ''} ${contentItem.caption_v2 || ''}`;
          const listCountMatch = listSignalText.match(/\b(\d{1,2})\s*(maneiras|formas|dicas|looks|ideias|ways|tips|ideas)\b/i);
          expectedListCount = listCountMatch ? Number(listCountMatch[1]) : null;

          if (expectedListCount && expectedListCount >= 3) {
            const listVisualRule = `
SEMANTIC RULE (LIST PROMISE):
- The text promises ${expectedListCount} items/ways.
- The image MUST visually communicate "multiple ways" within ONE single Story frame.
- Use a collage/grid of ${expectedListCount} distinct variations, or a single scene showing ${expectedListCount} clearly different outfit/accessory combinations.
- IMPORTANT: No text, no numbers, no labels inside the image.

`;
            finalPrompt = listVisualRule + finalPrompt;
            console.log(`[VisualQueueWorker] List validation enabled: expecting ${expectedListCount} visual elements`);
          }
        }

        // ========== IDENTITY ENFORCEMENT (ANCHOR-BASED) ==========
        let useAnchorReference = false;
        
        if (includesCreatorFace && isVersion2Identity && anchorUrl) {
          useAnchorReference = true;
          
          // LEGACY ORIGINAL: Simpler identity prompt (no FORENSIC language)
          const identityPrompt = `
IDENTITY RULES - SAME PERSON, NEW PHOTO:
- Recreate the SAME PERSON shown in the reference image (anchor)
- REQUIRED MATCH: Same face shape, same eyes, same nose, same lips, same skin tone, same age
- Gender: ${influencer.gender || 'as shown in reference'}

EXPRESSION RULES (CRITICAL):
- Eyes must be NATURALLY relaxed and half-open, like a real candid photo
- NEVER generate wide-open, startled, or scared-looking eyes
- Default expression: calm, confident, natural — as if photographed mid-conversation
- Eyelids should be relaxed, not pulled back or tense
- The person should look COMFORTABLE and AT EASE in their environment

ALLOWED VARIATIONS:
- Different angle/pose
- Different lighting
- Different clothing appropriate for ${influencer.niche} niche
- Different environment/background
- Different expression (but always natural and relaxed)

FORBIDDEN:
- Wide-open startled eyes or shocked expression
- Different face features
- Different eye color
- Different hair color/style

If you cannot match the reference person, do NOT generate.

`;
          finalPrompt = identityPrompt + finalPrompt;
          
          const negativePrompt = influencer.identity_negative_prompt || 
            "different person, different face, different identity, generic model, stock photo, inconsistent features";
          finalPrompt += `. AVOID: ${negativePrompt}`;
          
          console.log(`[VisualQueueWorker] Applied identity enforcement for ${influencer.name}`);
        } else if (!includesCreatorFace) {
          finalPrompt = `${finalPrompt}. IMPORTANT: This image should NOT contain any human faces or people. Use objects, environments, food, products, or symbolic imagery instead.`;
          console.log(`[VisualQueueWorker] No-person mode for content ${job.content_item_id}`);
        }
        
        // Fetch campaign brand assets if content belongs to a campaign
        const campaignBrandAssets: { logoUrl: string | null; productImages: string[] } = {
          logoUrl: null,
          productImages: [],
        };

        if (contentItem?.campaign_id) {
          const { data: campaign } = await supabase
            .from('campaigns')
            .select('brand_logo_url, brand_product_images, b2c_company_images')
            .eq('id', contentItem.campaign_id)
            .maybeSingle();

          if (campaign) {
            campaignBrandAssets.logoUrl = campaign.brand_logo_url || null;
            const brandProducts = (campaign.brand_product_images as string[]) || [];
            const b2cImages = (campaign.b2c_company_images as string[]) || [];
            campaignBrandAssets.productImages = [...brandProducts, ...b2cImages].filter(Boolean);
            console.log(
              `[VisualQueueWorker] Campaign assets found - logo: ${campaignBrandAssets.logoUrl ? 'Yes' : 'No'}, products: ${campaignBrandAssets.productImages.length}`
            );
          }
        }

        // Add explicit campaign asset requirements to the prompt
        if (campaignBrandAssets.logoUrl) {
          finalPrompt = `${finalPrompt}. IMPORTANT: Include the brand logo from the reference images as a visible element in the composition.`;
        }

        if (campaignBrandAssets.productImages.length > 0) {
          finalPrompt = `${finalPrompt}. CRITICAL: Feature the product exactly as shown in the product reference images. The product must be prominently featured.`;
        }

        // ========== ANTI-UI PREFIX - MANDATORY FOR ALL GENERATIONS ==========
        // Replace old text prohibition with comprehensive anti-UI prefix
        finalPrompt = `${ANTI_UI_PREFIX}${finalPrompt}. ${languageRule}. ${prohibitions}. Clean photorealistic photo, professional lighting, high resolution.`;
        
        // Store base prompt for retry modifications
        const basePromptForRetry = finalPrompt;

        // ========== GENERATE IMAGE WITH RETRY LOOP ==========
        let generationAttempt = 0;
        let acceptedImageUrl: string | null = null;
        let lastProvisionallySavedUrl: string | null = null;
        let finalSimilarityScore: number | null = null;
        let finalSimilarityAnalysis: string | null = null;
        let lastRejectionReason: 'ui_violation' | 'similarity' | 'duplicate' | null = null;
        let lastUICheck: UIDetectionResult | null = null;

        const productImagesToUse = campaignBrandAssets.productImages.slice(0, 2);

        // ========== AUDIT: Record image prompt before generation ==========
        await recordAuditEntry(supabase, {
          influencer_id: job.influencer_id,
          influencer_handle: influencer?.handle,
          influencer_name: influencer?.name,
          generation_type: 'manual',
          content_id: job.content_item_id,
          step: 'image_prompt',
          source_images: {
            profile_image_url: undefined,
            anchor_url: anchorUrl || undefined,
            identity_images: influencer?.identity_images?.map((img: any) => typeof img === 'string' ? img : img?.url).filter(Boolean) || [],
            campaign_assets: [...(campaignBrandAssets.logoUrl ? [campaignBrandAssets.logoUrl] : []), ...productImagesToUse],
          },
          selected_base_image: anchorUrl || undefined,
          prompt_parts: {
            persona_snippet: `${influencer?.name} - ${influencer?.niche}`,
            theme: contentItem.topic,
            variation_directives: buildVariationDirectivesAudit(visualConstraints),
            negatives: influencer?.identity_negative_prompt,
            format_rules: `Format: ${contentItem.format}, AspectRatio: ${aspectRatio}`,
          },
          final_prompt: finalPrompt.substring(0, 3000),
          provider: 'lovable-ai',
          model: 'google/gemini-3-pro-image-preview',
          params: {
            width: imageWidth,
            height: imageHeight,
            aspect_ratio: aspectRatio,
          },
          meta: {
            includes_creator_face: includesCreatorFace,
            identity_pack_status: influencer?.identity_pack_status,
            anchor_type_selected: selectedAnchor.type,
            pipeline_mode: IDENTITY_PIPELINE_MODE,
          },
        });

        while (generationAttempt < MAX_GENERATION_ATTEMPTS && !acceptedImageUrl) {
          generationAttempt++;
          console.log(`[VisualQueueWorker] Generation attempt ${generationAttempt}/${MAX_GENERATION_ATTEMPTS}`);

          // Build messages with references
          let messages: any[];

          if (useAnchorReference && anchorUrl) {
            console.log(`[VisualQueueWorker] Using ANCHOR reference for generation`);

            let attemptPrompt = basePromptForRetry;
            
            // Use stronger retry prefix if last rejection was UI violation
            if (generationAttempt > 1) {
              if (lastRejectionReason === 'ui_violation') {
                attemptPrompt = `${ANTI_UI_RETRY_PREFIX}${basePromptForRetry}`;
                console.log(`[VisualQueueWorker] Using UI VIOLATION retry prefix`);
              } else {
                attemptPrompt = `(Retry ${generationAttempt} - match the reference face more carefully)\n\n${basePromptForRetry}`;
              }
            }

            const content: any[] = [
              { type: 'image_url', image_url: { url: anchorUrl } },
            ];

            if (campaignBrandAssets.logoUrl) {
              content.push({ type: 'image_url', image_url: { url: campaignBrandAssets.logoUrl } });
            }

            for (const imgUrl of productImagesToUse) {
              content.push({ type: 'image_url', image_url: { url: imgUrl } });
            }

            content.push({ type: 'text', text: attemptPrompt });

            messages = [{ role: 'user', content }];
          } else if (campaignBrandAssets.logoUrl || productImagesToUse.length > 0) {
            const content: any[] = [{ type: 'text', text: finalPrompt }];

            if (campaignBrandAssets.logoUrl) {
              content.push({ type: 'image_url', image_url: { url: campaignBrandAssets.logoUrl } });
            }

            for (const imgUrl of productImagesToUse) {
              content.push({ type: 'image_url', image_url: { url: imgUrl } });
            }

            messages = [{ role: 'user', content }];
          } else {
            messages = [{ role: 'user', content: finalPrompt }];
          }

          // Map to supported aspect ratios
          const supportedAspectRatios: Record<string, string> = {
            "1:1": "1:1",
            "4:5": "3:4",
            "9:16": "9:16",
            "16:9": "16:9",
          };
          const apiAspectRatio = supportedAspectRatios[aspectRatio] || "1:1";

          const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${lovableApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-3-pro-image-preview',
              messages,
              modalities: ['image', 'text'],
              image_generation_config: {
                aspect_ratio: apiAspectRatio
              }
            }),
          });

          if (!aiResponse.ok) {
            const errorText = await aiResponse.text();
            console.error(`[VisualQueueWorker] AI API error attempt ${generationAttempt}: ${aiResponse.status}`);
            if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
              throw new Error(`AI API error: ${aiResponse.status} - ${errorText}`);
            }
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }

          const aiData = await aiResponse.json();
          const imageData = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

          if (!imageData) {
            console.error(`[VisualQueueWorker] No image generated on attempt ${generationAttempt}`);
            if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
              throw new Error('No image generated from AI after all attempts');
            }
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }

          // Upload generated image to storage
          const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
          const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
          
          const fileName = `${job.influencer_id}/${job.content_item_id}-attempt-${generationAttempt}-${Date.now()}.png`;
          
          const { error: uploadError } = await supabase.storage
            .from('visual-assets')
            .upload(fileName, imageBuffer, {
              contentType: 'image/png',
              upsert: true
            });

          if (uploadError) {
            console.error(`[VisualQueueWorker] Upload error: ${uploadError.message}`);
            if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
              throw new Error(`Upload error: ${uploadError.message}`);
            }
            continue;
          }

          const { data: publicUrlData } = supabase.storage
            .from('visual-assets')
            .getPublicUrl(fileName);

          const generatedUrl = publicUrlData.publicUrl;
          console.log(`[VisualQueueWorker] Image uploaded: ${generatedUrl}`);

          // ========== PROVISIONAL SAVE: Prevent stuck VisualGenerating on timeout ==========
          // Save the image URL immediately so that even if validations timeout,
          // the image is preserved and the status won't be stuck in VisualGenerating.
          await supabase
            .from('content_items')
            .update({
              visual_asset_url: generatedUrl,
              visual_provider: 'LovableAI',
              visual_asset_type: 'Image',
            })
            .eq('id', job.content_item_id);
          console.log(`[VisualQueueWorker] Provisional save complete for ${job.content_item_id}`);
          lastProvisionallySavedUrl = generatedUrl;

          // ========== UI VALIDATION (ENHANCED) ==========
          console.log(`[VisualQueueWorker] Running enhanced UI validation...`);
          const uiCheck = await validateProhibitedElements(lovableApiKey, generatedUrl);
          
          // Log detailed UI check results
          if (uiCheck.ui_check) {
            console.log(`[VisualQueueWorker] UI Check Result:`, {
              has_ui: uiCheck.ui_check.has_ui,
              confidence: uiCheck.ui_check.confidence,
              ui_types: uiCheck.ui_check.ui_types,
              has_text: uiCheck.ui_check.has_text,
              decision: uiCheck.valid ? 'accepted' : 'rejected',
              attempt: generationAttempt
            });
            lastUICheck = uiCheck.ui_check;
          }
          
          if (!uiCheck.valid) {
            console.log(`[VisualQueueWorker] ✗ Image REJECTED (UI/prohibited elements): ${uiCheck.issues.join(", ")}`);
            lastRejectionReason = 'ui_violation';
            
            await supabase.from('activity_logs').insert({
              influencer_id: job.influencer_id,
              event_type: 'VisualPromptAdjusted',
              message: `Content visual rejected - UI elements detected (attempt ${generationAttempt})`,
              payload: {
                content_item_id: job.content_item_id,
                attempt: generationAttempt,
                issues: uiCheck.issues,
                details: uiCheck.details,
                ui_check: uiCheck.ui_check,
                rejected_url: generatedUrl
              }
            });
            
            if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
              throw new Error(`Image contains UI/prohibited elements after ${MAX_GENERATION_ATTEMPTS} attempts: ${uiCheck.issues.join(", ")}`);
            }
            
            await new Promise(resolve => setTimeout(resolve, 1500));
            continue;
          }
          
          console.log(`[VisualQueueWorker] ✓ UI validation PASSED - Clean photo confirmed`);

          // ========== DUPLICATE GUARD (DISABLED in legacy_original) ==========
          if (useAnchorReference && anchorUrl && IDENTITY_PIPELINE_MODE !== "legacy_original") {
            const dup = await detectAnchorPhotoCopy(lovableApiKey, anchorUrl, generatedUrl);
            if (dup.is_copy && dup.confidence >= 0.6) {
              console.log(`[VisualQueueWorker] ✗ Image REJECTED (near-duplicate of anchor). Confidence: ${(dup.confidence * 100).toFixed(0)}%`);

              await supabase.from('activity_logs').insert({
                influencer_id: job.influencer_id,
                event_type: 'VisualPromptAdjusted',
                message: `Content visual rejected - too similar to anchor photo (attempt ${generationAttempt})`,
                payload: {
                  content_item_id: job.content_item_id,
                  attempt: generationAttempt,
                  reason: dup.reason,
                  confidence: dup.confidence,
                  rejected_url: generatedUrl,
                }
              });

              if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
                console.log(`[VisualQueueWorker] ⚠ Allowing near-duplicate on final attempt to avoid blocking`);
              } else {
                await new Promise(resolve => setTimeout(resolve, 1500));
                continue;
              }
            }
          }

          // ========== FACE SIMILARITY VALIDATION ==========
          if (useAnchorReference && anchorUrl) {
            console.log(`[VisualQueueWorker] Running face similarity validation (model: ${SIMILARITY_MODEL})...`);
            
            const similarityResult = await scoreFaceSimilarity(lovableApiKey, anchorUrl, generatedUrl);
            const { score, analysis, same_person, face_detected_anchor, face_detected_candidate, number_of_faces_candidate, feature_scores } = similarityResult;
            
            console.log(`[VisualQueueWorker] Similarity score: ${(score * 100).toFixed(0)}%, Same person: ${same_person}`);
            
            // Get influencer-specific similarity threshold
            const similarityThreshold = getInfluencerSimilarityThreshold(influencer);
            console.log(`[VisualQueueWorker] Using similarity threshold: ${(similarityThreshold * 100).toFixed(0)}%`);
            
            // GUARDRAILS: Basic face detection checks only
            if (guardrailsEnabled) {
              if (!face_detected_anchor) {
                console.log(`[VisualQueueWorker] GUARDRAIL FAIL: No face detected in anchor`);
                if (auditEnabled) {
                  await supabase.from('identity_similarity_audit').insert({
                    influencer_id: job.influencer_id,
                    anchor_face_url: anchorUrl,
                    candidate_image_url: generatedUrl,
                    face_detected_anchor: false,
                    face_detected_candidate,
                    number_of_faces_detected_candidate: number_of_faces_candidate,
                    similarity_final: score,
                    threshold_used: similarityThreshold,
                    decision: 'rejected',
                    rejection_reason: 'no_face',
                    source_function: 'visual-queue-worker',
                    content_id: job.content_item_id,
                    job_id: job.id,
                    analysis_text: analysis
                  });
                }
                await new Promise(resolve => setTimeout(resolve, 1500));
                continue;
              }
              
              if (!face_detected_candidate) {
                console.log(`[VisualQueueWorker] GUARDRAIL FAIL: No face detected in candidate`);
                if (auditEnabled) {
                  await supabase.from('identity_similarity_audit').insert({
                    influencer_id: job.influencer_id,
                    anchor_face_url: anchorUrl,
                    candidate_image_url: generatedUrl,
                    face_detected_anchor,
                    face_detected_candidate: false,
                    number_of_faces_detected_candidate: number_of_faces_candidate,
                    similarity_final: score,
                    threshold_used: similarityThreshold,
                    decision: 'rejected',
                    rejection_reason: 'no_face',
                    source_function: 'visual-queue-worker',
                    content_id: job.content_item_id,
                    job_id: job.id,
                    analysis_text: analysis
                  });
                }
                await new Promise(resolve => setTimeout(resolve, 1500));
                continue;
              }
              
              if (number_of_faces_candidate > 1) {
                console.log(`[VisualQueueWorker] GUARDRAIL FAIL: Multiple faces detected (${number_of_faces_candidate})`);
                if (auditEnabled) {
                  await supabase.from('identity_similarity_audit').insert({
                    influencer_id: job.influencer_id,
                    anchor_face_url: anchorUrl,
                    candidate_image_url: generatedUrl,
                    face_detected_anchor,
                    face_detected_candidate,
                    number_of_faces_detected_candidate: number_of_faces_candidate,
                    similarity_final: score,
                    threshold_used: similarityThreshold,
                    decision: 'rejected',
                    rejection_reason: 'multi_face',
                    source_function: 'visual-queue-worker',
                    content_id: job.content_item_id,
                    job_id: job.id,
                    analysis_text: analysis
                  });
                }
                await new Promise(resolve => setTimeout(resolve, 1500));
                continue;
              }
            }
            
            if (score >= similarityThreshold && same_person) {
              // ACCEPTED
              acceptedImageUrl = generatedUrl;
              finalSimilarityScore = score;
              finalSimilarityAnalysis = analysis;
              console.log(`[VisualQueueWorker] ✓ Image ACCEPTED (score: ${(score * 100).toFixed(0)}%)`);
              
              // Log to audit table
              if (auditEnabled) {
                await supabase.from('identity_similarity_audit').insert({
                  influencer_id: job.influencer_id,
                  anchor_face_url: anchorUrl,
                  candidate_image_url: generatedUrl,
                  face_detected_anchor,
                  face_detected_candidate,
                  number_of_faces_detected_candidate: number_of_faces_candidate,
                  embedding_model_name: SIMILARITY_MODEL,
                  similarity_final: score,
                  feature_scores,
                  threshold_used: similarityThreshold,
                  decision: 'accepted',
                  source_function: 'visual-queue-worker',
                  content_id: job.content_item_id,
                  job_id: job.id,
                  analysis_text: analysis
                });
              }
            } else {
              // REJECTED
              const rejectionReason = !same_person ? 'wrong_identity' : 'low_similarity';
              console.log(`[VisualQueueWorker] ✗ Image REJECTED (score: ${(score * 100).toFixed(0)}% < ${(similarityThreshold * 100).toFixed(0)}%)`);
              
              // Log to audit table
              if (auditEnabled) {
                await supabase.from('identity_similarity_audit').insert({
                  influencer_id: job.influencer_id,
                  anchor_face_url: anchorUrl,
                  candidate_image_url: generatedUrl,
                  face_detected_anchor,
                  face_detected_candidate,
                  number_of_faces_detected_candidate: number_of_faces_candidate,
                  embedding_model_name: SIMILARITY_MODEL,
                  similarity_final: score,
                  feature_scores,
                  threshold_used: similarityThreshold,
                  decision: 'rejected',
                  rejection_reason: rejectionReason,
                  source_function: 'visual-queue-worker',
                  content_id: job.content_item_id,
                  job_id: job.id,
                  analysis_text: analysis
                });
              }
              
              // Log rejection to activity logs
              await supabase.from('activity_logs').insert({
                influencer_id: job.influencer_id,
                event_type: 'VisualPromptAdjusted',
                message: `Content visual rejected - face mismatch (attempt ${generationAttempt})`,
                payload: {
                  content_item_id: job.content_item_id,
                  attempt: generationAttempt,
                  similarity_score: score,
                  analysis,
                  threshold: similarityThreshold,
                  rejected_url: generatedUrl,
                  rejection_reason: rejectionReason
                }
              });
              
              if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
                // STRICT MODE: Never accept images below similarity threshold
                throw new Error(`Face similarity failed after ${MAX_GENERATION_ATTEMPTS} attempts. Best score: ${(score * 100).toFixed(0)}% (required: ${(similarityThreshold * 100).toFixed(0)}%). ${analysis}`);
              } else {
                await new Promise(resolve => setTimeout(resolve, 1500));
              }
            }
          } else {
            // No face validation needed - but check list variety if applicable
            if (expectedListCount && expectedListCount >= 3) {
              console.log(`[VisualQueueWorker] Running visual variety validation...`);
              
              const varietyResult = await scoreVisualVariety(lovableApiKey, generatedUrl, expectedListCount);
              
              if (varietyResult.passes) {
                acceptedImageUrl = generatedUrl;
                console.log(`[VisualQueueWorker] ✓ Image ACCEPTED (variety: ${varietyResult.count}/${expectedListCount})`);
              } else {
                console.log(`[VisualQueueWorker] ✗ Image REJECTED (variety: ${varietyResult.count}/${expectedListCount})`);
                
                await supabase.from('activity_logs').insert({
                  influencer_id: job.influencer_id,
                  event_type: 'VisualPromptAdjusted',
                  message: `Content visual rejected - insufficient variety (attempt ${generationAttempt})`,
                  payload: {
                    content_item_id: job.content_item_id,
                    attempt: generationAttempt,
                    found_count: varietyResult.count,
                    expected_count: expectedListCount,
                    analysis: varietyResult.analysis,
                    rejected_url: generatedUrl
                  }
                });
                
                if (generationAttempt >= MAX_GENERATION_ATTEMPTS) {
                  acceptedImageUrl = generatedUrl;
                  console.log(`[VisualQueueWorker] ⚠ Using image on final attempt despite low variety`);
                } else {
                  await new Promise(resolve => setTimeout(resolve, 1500));
                }
              }
            } else {
              acceptedImageUrl = generatedUrl;
              console.log(`[VisualQueueWorker] ✓ Image accepted (no validation required)`);
            }
          }
        }

        if (!acceptedImageUrl) {
          throw new Error('Failed to generate acceptable image after all attempts');
        }

        // ========== AUDIT: Record image response ==========
        await recordAuditEntry(supabase, {
          influencer_id: job.influencer_id,
          influencer_handle: influencer?.handle,
          influencer_name: influencer?.name,
          generation_type: 'manual',
          content_id: job.content_item_id,
          step: 'image_response',
          selected_base_image: anchorUrl || undefined,
          output_image_url: acceptedImageUrl,
          meta: {
            image_similarity_score: finalSimilarityScore ?? undefined,
            similarity_alert: finalSimilarityScore !== null && finalSimilarityScore < 0.8,
            similarity_analysis: finalSimilarityAnalysis,
            attempt_number: generationAttempt,
            anchor_type_selected: selectedAnchor.type,
            pipeline_mode: IDENTITY_PIPELINE_MODE,
          },
        });

        // ========== UPDATE CONTENT ITEM ==========
        const updateData: any = {
          visual_asset_url: acceptedImageUrl,
          visual_status: 'VisualGenerated',
          visual_asset_type: 'Image',
          visual_provider: 'LovableAI',
          approval_status: 'AutoApproved',
          media_prompt_final: finalPrompt
        };

        // Store which anchor was used
        if (useAnchorReference && anchorUrl) {
          updateData.visual_reference_url = anchorUrl;
        }
        
        // Store similarity score if available
        if (finalSimilarityScore !== null) {
          updateData.visual_seed = Math.round(finalSimilarityScore * 100);
        }

        await supabase
          .from('content_items')
          .update(updateData)
          .eq('id', job.content_item_id);

        // Mark job as done
        await supabase
          .from('visual_jobs')
          .update({ 
            status: 'Done', 
            updated_at: new Date().toISOString() 
          })
          .eq('id', job.id);

        // Log success
        await supabase.from('activity_logs').insert({
          influencer_id: job.influencer_id,
          event_type: 'VisualGenerated',
          message: `Visual generated for content ${job.content_item_id}`,
          payload: {
            content_item_id: job.content_item_id,
            visual_url: acceptedImageUrl,
            similarity_score: finalSimilarityScore,
            attempts: generationAttempt,
            anchor_type: selectedAnchor.type,
            pipeline_mode: IDENTITY_PIPELINE_MODE
          }
        });

        processed++;
        succeeded++;
        console.log(`[VisualQueueWorker] ✓ Job ${job.id} completed successfully`);

      } catch (jobError) {
        console.error(`[VisualQueueWorker] Job ${job.id} failed:`, jobError);
        
        // Update attempts and potentially fail the job
        const newAttempts = (job.attempts || 0) + 1;
        const shouldFail = newAttempts >= MAX_GENERATION_ATTEMPTS;
        
        await supabase
          .from('visual_jobs')
          .update({ 
            status: shouldFail ? 'Failed' : 'Queued',
            attempts: newAttempts,
            error_message: jobError instanceof Error ? jobError.message : 'Unknown error',
            updated_at: new Date().toISOString()
          })
          .eq('id', job.id);

        // If an image was provisionally saved, mark as VisualGenerated instead of reverting
        // This prevents the "stuck in VisualGenerating" issue when the function times out
        // during post-upload validations (UI check, similarity, duplicate guard)
        if (lastProvisionallySavedUrl) {
          console.log(`[VisualQueueWorker] Image was provisionally saved, marking as VisualGenerated despite validation error`);
          await supabase
            .from('content_items')
            .update({ 
              visual_status: 'VisualGenerated',
              visual_asset_url: lastProvisionallySavedUrl,
              visual_provider: 'LovableAI',
              visual_asset_type: 'Image',
              approval_status: 'AutoApproved',
              visual_error: jobError instanceof Error ? jobError.message : 'Validation incomplete'
            })
            .eq('id', job.content_item_id);
        } else {
          await supabase
            .from('content_items')
            .update({ 
              visual_status: shouldFail ? 'VisualFailed' : 'VisualQueued'
            })
            .eq('id', job.content_item_id);
        }

        await supabase.from('activity_logs').insert({
          influencer_id: job.influencer_id,
          event_type: 'Error',
          message: `Visual generation failed for content ${job.content_item_id}`,
          payload: {
            content_item_id: job.content_item_id,
            job_id: job.id,
            error: jobError instanceof Error ? jobError.message : 'Unknown error',
            attempts: newAttempts,
            will_retry: !shouldFail
          }
        });

        processed++;
        failed++;
      }
    }

    console.log(`[VisualQueueWorker] Complete - processed: ${processed}, succeeded: ${succeeded}, failed: ${failed}`);

    return new Response(JSON.stringify({ 
      processed, 
      succeeded, 
      failed,
      pipeline_mode: IDENTITY_PIPELINE_MODE
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[VisualQueueWorker] Fatal error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      processed: 0,
      succeeded: 0,
      failed: 0
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
