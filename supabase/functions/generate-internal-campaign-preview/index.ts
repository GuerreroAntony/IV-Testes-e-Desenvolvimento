import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')!;

interface InfluencerData {
  id: string;
  name: string;
  handle: string;
  gender?: string;
  anchor_face_url?: string;
  persona: {
    voice_style?: string;
    bio?: string;
    personality?: string;
    dont_list?: string;
    forbidden_topics?: string;
  } | null;
  action?: string | null;
  expression?: string | null;
}

interface GeneratePreviewRequest {
  campaign_id: string;
  asset_id?: string;
  format: 'feed_1_1' | 'feed_4_5' | 'story' | 'reels';
  campaign_prompt: string;
  influencer_ids: string[];
  influencer_data: InfluencerData[];
  brand_assets?: string[];
  regenerate_visual?: boolean;
  regenerate_text?: boolean;
}

// Identity enforcement prompt - same as visual-queue-worker
function buildIdentityPrompt(influencerData: InfluencerData[]): string {
  const isCollab = influencerData.length > 1;
  
  let identityPrompt = `
IDENTITY RULES - SAME PERSON(S), NEW PHOTO:
`;

  if (isCollab) {
    identityPrompt += `CRITICAL: This is a COLLAB with EXACTLY ${influencerData.length} influencers. Each must be clearly identifiable.

`;
    influencerData.forEach((inf, idx) => {
      identityPrompt += `INFLUENCER ${idx + 1} - ${inf.name}:
- REQUIRED: Match face shape, eyes, nose, lips, skin tone, age from anchor reference
- Gender: ${inf.gender || 'as shown in reference'}
- Must be clearly distinguishable from other influencers in the scene
`;
    });
  } else {
    const inf = influencerData[0];
    identityPrompt += `- Recreate the SAME PERSON shown in the reference image (anchor)
- REQUIRED MATCH: Same face shape, same eyes, same nose, same lips, same skin tone, same age
- Gender: ${inf.gender || 'as shown in reference'}
`;
  }

  identityPrompt += `
ALLOWED VARIATIONS:
- Different angle/pose
- Different lighting
- Different clothing
- Different environment/background
- Different expression

FORBIDDEN:
- Different face features
- Different eye color
- Different hair color/style
- Omitting any selected influencer
- Adding people not in the reference images

If you cannot match the reference person(s), do NOT generate.

`;
  return identityPrompt;
}

async function generateCaption(
  prompt: string, 
  originInfluencer: InfluencerData,
  otherInfluencers: InfluencerData[],
  format: string,
  isCollab: boolean
): Promise<string> {
  // Build the voice/persona of the origin influencer
  const persona = originInfluencer.persona;
  const voiceStyle = persona?.voice_style || 'autêntico e envolvente';
  const personality = persona?.personality || 'amigável';
  const bio = persona?.bio || '';
  const dontList = persona?.dont_list || '';
  const forbiddenTopics = persona?.forbidden_topics || '';
  
  // For collabs, list the other influencers to mention
  const collabMentions = isCollab && otherInfluencers.length > 0
    ? `\n\nCOLAB: Mencione naturalmente seus parceiros de collab: ${otherInfluencers.map(i => `@${i.handle} (${i.name})`).join(', ')}. Pode ser algo como "gravando com a gata @fulana" ou "momento especial com @ciclano" - seja natural e humano.`
    : '';

  const avoidRules = dontList || forbiddenTopics 
    ? `\n\nEVITAR: ${dontList} ${forbiddenTopics}`
    : '';

  const systemPrompt = `Você é ${originInfluencer.name} (@${originInfluencer.handle}), uma influenciadora digital.

ESCREVA NA PRIMEIRA PESSOA, COMO SE VOCÊ FOSSE ESSA PESSOA.

SUA VOZ E ESTILO:
- Tom: ${voiceStyle}
- Personalidade: ${personality}
${bio ? `- Bio: ${bio}` : ''}
${avoidRules}
${collabMentions}

REGRAS DA LEGENDA:
- Formato: ${format === 'story' ? 'Story (curto, direto, até 120 chars)' : format === 'reels' ? 'Reels (dinâmico, call-to-action forte)' : 'Feed Post (máximo 280 chars)'}
- Escreva como se fosse um post real seu
- Não use aspas na resposta
- Inclua 3-5 hashtags relevantes no final
- Seja autêntica e natural, como se estivesse conversando com seus seguidores`;

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Crie uma legenda para: ${prompt}` }
      ],
      max_tokens: 400,
      temperature: 0.8
    }),
  });

  if (!response.ok) {
    throw new Error(`Caption generation failed: ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content || "Legenda padrão";
}

function buildCollabImagePrompt(
  basePrompt: string,
  influencerData: InfluencerData[],
  brandAssets: string[]
): string {
  const isCollab = influencerData.length > 1;
  
  // CRITICAL anti-text rules first
  let prompt = `ABSOLUTE RULES - NEVER VIOLATE:
1. NO text, captions, CTAs, slogans, watermarks, or ANY written words inside the image.
2. NO UI elements, app interfaces, buttons, or overlays.
3. NO frames, borders, or Instagram-style templates.
4. Output ONLY a clean, photorealistic lifestyle/editorial photograph.

`;

  prompt += `Professional social media content. Ultra-realistic photography style. `;
  
  if (isCollab) {
    prompt += `IMPORTANT: This is a COLLAB image featuring EXACTLY ${influencerData.length} influencers together in the SAME scene. Do NOT generate separate images. Do NOT add extra people. `;
  }
  
  // Add each influencer with their specific actions/expressions
  // CRITICAL: Do NOT include persona text (bio, personality, voice_style) in image prompts.
  // These cause "textual noise" that makes the AI reinterpret faces instead of preserving anchor identity.
  // Persona data is reserved EXCLUSIVELY for caption/text generation.
  influencerData.forEach((inf, idx) => {
    prompt += `\n\nInfluencer ${idx + 1} - ${inf.name}:`;
    prompt += ` SAME PERSON as anchor reference image ${idx + 1}. MUST preserve their exact facial identity from the anchor photo.`;
    prompt += ` Gender: ${inf.gender || 'as shown in anchor reference'}.`;
    
    if (inf.action) {
      prompt += ` Action/pose: ${inf.action}.`;
    }
    
    if (inf.expression) {
      prompt += ` Expression/emotion: ${inf.expression}.`;
    }
  });
  
  // Add the main campaign objective
  prompt += `\n\nCampaign context: ${basePrompt}`;
  
  // Add collab interaction notes
  if (isCollab) {
    prompt += `\n\nAll ${influencerData.length} influencers MUST appear naturally together in the same frame, interacting in a coherent and realistic way. The composition should feel like a genuine moment between them, not staged.`;
  }
  
  // Add brand assets reference
  if (brandAssets && brandAssets.length > 0) {
    prompt += `\n\nBrand visual references have been provided - incorporate the brand identity, products, and environment naturally into the scene.`;
  }
  
  prompt += `\n\nHigh quality, vibrant colors, engaging editorial composition. Clean image with NO text overlays whatsoever.`;
  
  return prompt;
}

// Supported image formats for Gemini API
const SUPPORTED_IMAGE_FORMATS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.tiff'];

// Known storage buckets that only accept images
const KNOWN_IMAGE_BUCKETS = ['brand-assets', 'visual-assets', 'identity-images', 'campaign-assets', 'client-logos'];

function isSupportedImageFormat(url: string): boolean {
  const lowerUrl = url.toLowerCase();
  // Check explicit extension
  if (SUPPORTED_IMAGE_FORMATS.some(ext => lowerUrl.includes(ext))) return true;
  // Trust URLs from our own storage buckets (uploads are image-only)
  if (KNOWN_IMAGE_BUCKETS.some(bucket => lowerUrl.includes(`/${bucket}/`))) return true;
  return false;
}

// MINIMUM SIMILARITY THRESHOLD - 92%
const MINIMUM_SIMILARITY_SCORE = 0.92;
const MAX_GENERATION_ATTEMPTS = 3;

/**
 * Record identity validation to audit table for diagnostics
 */
async function recordIdentityAudit(
  supabase: any,
  influencerId: string,
  anchorUrl: string,
  candidateUrl: string,
  validationResult: { 
    score: number; 
    reason: string;
    featureScores?: Record<string, number>;
    instantRecognition?: boolean;
  },
  attempt: number
): Promise<void> {
  try {
    const decision = validationResult.score >= MINIMUM_SIMILARITY_SCORE ? 'accepted' : 'rejected';
    
    let rejectionReason: 'no_face' | 'multi_face' | 'low_similarity' | 'wrong_identity' | null = null;
    if (decision === 'rejected') {
      if (validationResult.reason.toLowerCase().includes('no face')) {
        rejectionReason = 'no_face';
      } else if (validationResult.reason.toLowerCase().includes('multi')) {
        rejectionReason = 'multi_face';
      } else if (validationResult.instantRecognition === false) {
        rejectionReason = 'wrong_identity';
      } else {
        rejectionReason = 'low_similarity';
      }
    }

    await supabase
      .from('identity_similarity_audit')
      .insert({
        influencer_id: influencerId,
        anchor_face_url: anchorUrl,
        candidate_image_url: candidateUrl,
        face_detected_anchor: true,
        face_detected_candidate: !validationResult.reason.toLowerCase().includes('no face'),
        number_of_faces_detected_candidate: 1, // Approximate - detailed info would require parsing
        embedding_model_name: 'gemini-2.5-flash',
        embedding_model_version: 'internal-campaign-preview',
        similarity_raw: validationResult.score,
        similarity_final: validationResult.score,
        threshold_used: MINIMUM_SIMILARITY_SCORE,
        feature_scores: validationResult.featureScores || {},
        decision,
        rejection_reason: rejectionReason,
        source_function: 'generate-internal-campaign-preview',
        analysis_text: validationResult.reason,
        job_id: null,
        content_id: null
      });

    console.log(`[recordIdentityAudit] Logged ${decision} (score: ${validationResult.score.toFixed(2)}) for influencer ${influencerId}`);
  } catch (error) {
    // Don't fail the generation if audit logging fails
    console.error('[recordIdentityAudit] Failed to log audit:', error);
  }
}

/**
 * Validate generated image against anchor photos using AI similarity check
 * Returns a score between 0 and 1
 */
async function validateSimilarity(
  generatedImageUrl: string,
  anchorUrls: string[],
  influencerIds?: string[],
  supabase?: any
): Promise<{ score: number; reason: string; featureScores?: Record<string, number>; instantRecognition?: boolean }> {
  if (anchorUrls.length === 0) {
    console.warn('[validateSimilarity] No anchor photos to validate against');
    return { score: 0.95, reason: 'No anchors provided - skipping validation' };
  }

  try {
    const messageContent: any[] = [];
    
    // Add anchor photos first
    for (const anchorUrl of anchorUrls) {
      if (anchorUrl && isSupportedImageFormat(anchorUrl)) {
        messageContent.push({
          type: "image_url",
          image_url: { url: anchorUrl }
        });
      }
    }
    
    // Add generated image
    messageContent.push({
      type: "image_url",
      image_url: { url: generatedImageUrl }
    });
    
    // Add validation prompt
    messageContent.push({
      type: "text",
      text: `FACIAL IDENTITY VALIDATION - Digital Twin Protocol

You are a forensic identity verification system. The first ${anchorUrls.length} image(s) are ANCHOR/REFERENCE photos of the influencer(s).
The LAST image is the GENERATED content that must match.

For EACH person in the anchor references, verify if they appear in the generated image with the SAME IDENTITY:

CRITICAL FEATURES TO MATCH (each scored 0.0-1.0):
1. face_shape: Overall face contour and bone structure
2. eyes: Eye shape, size, color, and spacing
3. nose: Nose shape, bridge, and tip
4. lips: Lip shape, fullness, and proportions
5. skin_tone: Skin color and texture

RESPONSE FORMAT (JSON only):
{
  "overall_score": 0.XX,
  "instant_recognition": true/false,
  "feature_scores": {
    "face_shape": 0.XX,
    "eyes": 0.XX,
    "nose": 0.XX,
    "lips": 0.XX,
    "skin_tone": 0.XX
  },
  "verdict": "PASS" or "FAIL",
  "reason": "Brief explanation"
}

RULES:
- overall_score = average of all 5 feature scores
- instant_recognition: Would someone who knows the person immediately recognize them?
- If instant_recognition is FALSE, overall_score CANNOT exceed 0.88
- If any single feature < 0.85, overall_score CANNOT exceed 0.90
- PASS if overall_score >= 0.92 AND instant_recognition = true
- FAIL otherwise

Return ONLY valid JSON, no markdown.`
    });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: messageContent }],
        max_tokens: 500,
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[validateSimilarity] API error:', response.statusText);
      return { score: 0, reason: 'Validation API error' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    // Parse JSON response
    try {
      // Clean up response (remove markdown if present)
      const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const result = JSON.parse(jsonStr);
      
      console.log(`[validateSimilarity] Score: ${result.overall_score}, Recognition: ${result.instant_recognition}, Verdict: ${result.verdict}`);
      
      const validationResult = {
        score: result.overall_score || 0,
        reason: result.reason || result.verdict || 'Unknown',
        featureScores: result.feature_scores || {},
        instantRecognition: result.instant_recognition
      };

      // Log to audit table if supabase client and influencer IDs provided
      if (supabase && influencerIds && influencerIds.length > 0) {
        // Log audit for each influencer (for collabs, same image validates against multiple anchors)
        for (let i = 0; i < influencerIds.length && i < anchorUrls.length; i++) {
          await recordIdentityAudit(
            supabase,
            influencerIds[i],
            anchorUrls[i],
            generatedImageUrl,
            validationResult,
            1 // Attempt number will be tracked by caller
          );
        }
      }

      return validationResult;
    } catch (parseError) {
      console.error('[validateSimilarity] Failed to parse response:', content);
      return { score: 0, reason: 'Failed to parse validation response' };
    }
  } catch (error) {
    console.error('[validateSimilarity] Error:', error);
    return { score: 0, reason: 'Validation error' };
  }
}

/**
 * Validate a single influencer's identity in the generated image against their anchor.
 * Used for per-influencer validation in collabs.
 */
async function validateSingleInfluencer(
  generatedImageUrl: string,
  anchorUrl: string,
  influencerName: string,
  influencerId: string,
  supabase?: any
): Promise<{ score: number; reason: string; featureScores?: Record<string, number>; instantRecognition?: boolean }> {
  const messageContent: any[] = [];
  
  // Anchor photo first
  messageContent.push({
    type: "image_url",
    image_url: { url: anchorUrl }
  });
  
  // Generated image
  messageContent.push({
    type: "image_url",
    image_url: { url: generatedImageUrl }
  });
  
  messageContent.push({
    type: "text",
    text: `FACIAL IDENTITY VALIDATION - Single Person Check for "${influencerName}"

The FIRST image is the ANCHOR/REFERENCE photo of ${influencerName}.
The SECOND image is the GENERATED content.

You MUST verify that ${influencerName} appears in the generated image with the SAME facial identity as the anchor.
If ${influencerName} does NOT appear at all in the generated image, score MUST be 0.0.
If someone appears but looks different from the anchor, score based on actual similarity.

CRITICAL FEATURES TO MATCH (each scored 0.0-1.0):
1. face_shape: Overall face contour and bone structure
2. eyes: Eye shape, size, color, and spacing
3. nose: Nose shape, bridge, and tip
4. lips: Lip shape, fullness, and proportions
5. skin_tone: Skin color and texture

RESPONSE FORMAT (JSON only):
{
  "person_found": true/false,
  "overall_score": 0.XX,
  "instant_recognition": true/false,
  "feature_scores": {
    "face_shape": 0.XX,
    "eyes": 0.XX,
    "nose": 0.XX,
    "lips": 0.XX,
    "skin_tone": 0.XX
  },
  "verdict": "PASS" or "FAIL",
  "reason": "Brief explanation"
}

RULES:
- If person_found = false, overall_score = 0.0 and verdict = FAIL
- overall_score = average of all 5 feature scores
- instant_recognition: Would someone who knows ${influencerName} immediately recognize them?
- If instant_recognition is FALSE, overall_score CANNOT exceed 0.88
- If any single feature < 0.85, overall_score CANNOT exceed 0.90
- PASS if overall_score >= 0.92 AND instant_recognition = true
- FAIL otherwise

Return ONLY valid JSON, no markdown.`
  });

  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: messageContent }],
        max_tokens: 500,
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error(`[validateSingleInfluencer] API error for ${influencerName}:`, response.statusText);
      return { score: 0, reason: 'Validation API error' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const result = JSON.parse(jsonStr);
    
    console.log(`[validateSingleInfluencer] ${influencerName}: Score=${result.overall_score}, Found=${result.person_found}, Recognition=${result.instant_recognition}, Verdict=${result.verdict}`);
    
    const validationResult = {
      score: result.person_found === false ? 0 : (result.overall_score || 0),
      reason: result.reason || result.verdict || 'Unknown',
      featureScores: result.feature_scores || {},
      instantRecognition: result.instant_recognition
    };

    // Log to audit table
    if (supabase) {
      await recordIdentityAudit(supabase, influencerId, anchorUrl, generatedImageUrl, validationResult, 1);
    }

    return validationResult;
  } catch (error) {
    console.error(`[validateSingleInfluencer] Error for ${influencerName}:`, error);
    return { score: 0, reason: 'Validation error' };
  }
}

// Global start time for time budget management
let functionStartTime = Date.now();
const MAX_FUNCTION_TIME_MS = 140_000; // 140s budget (edge function limit ~150s)

function timeRemainingMs(): number {
  return MAX_FUNCTION_TIME_MS - (Date.now() - functionStartTime);
}

async function generateImageWithValidation(
  prompt: string, 
  aspectRatio: string,
  influencerAnchors: string[],
  influencerNames: string[],
  brandAssets?: string[],
  influencerIds?: string[],
  supabase?: any
): Promise<{ imageUrl: string; attempts: number; finalScore: number }> {
  let attempts = 0;
  let lastScore = 0;
  let lastFailedNames: string[] = [];
  const isCollab = influencerAnchors.length > 1;
  // Keep the best image URL in case all validation attempts fail but we have a generated image
  let bestImageUrl = "";
  let bestScore = 0;
  
  while (attempts < MAX_GENERATION_ATTEMPTS) {
    attempts++;
    const remaining = timeRemainingMs();
    console.log(`[generateImageWithValidation] Attempt ${attempts}/${MAX_GENERATION_ATTEMPTS} (collab=${isCollab}, anchors=${influencerAnchors.length}, time_remaining=${Math.round(remaining/1000)}s)`);
    
    // If we're running very low on time, FAIL - never return unvalidated images
    if (remaining < 20_000) {
      if (bestImageUrl && bestScore >= MINIMUM_SIMILARITY_SCORE) {
        return { imageUrl: bestImageUrl, attempts, finalScore: bestScore };
      }
      const scoreInfo = bestImageUrl ? ` Melhor score: ${bestScore.toFixed(2)} (mínimo: ${MINIMUM_SIMILARITY_SCORE})` : '';
      throw new Error(`Tempo de geração esgotado sem validação de identidade aprovada.${scoreInfo} A identidade do influenciador é inegociável. Tente novamente.`);
    }
    
    // Add stricter identity enforcement on retries
    let enhancedPrompt = prompt;
    if (attempts > 1) {
      const failedInfo = lastFailedNames.length > 0 
        ? `FAILED influencers: ${lastFailedNames.join(', ')}. Their faces MUST match the reference anchors exactly.`
        : `Score was ${lastScore.toFixed(2)}.`;
      enhancedPrompt = `CRITICAL RETRY: Previous attempt failed identity validation. ${failedInfo}
You MUST match the EXACT facial features from ALL reference anchor photos.
DO NOT use generic faces. Every person in the anchor references MUST be recognizable in the output.
Match for each person: face shape, eye shape/color, nose structure, lip shape, skin tone.

${prompt}`;
    }
    
    try {
      const imageUrl = await generateImageRaw(enhancedPrompt, aspectRatio, influencerAnchors, brandAssets);
      
      // Track best image
      if (!bestImageUrl) {
        bestImageUrl = imageUrl;
      }
      
      // NEVER skip validation - identity is the heart of the platform
      const timeForValidation = timeRemainingMs();
      if (timeForValidation < 25_000) {
        console.warn(`[generateImageWithValidation] ⏱ Not enough time for validation (${Math.round(timeForValidation/1000)}s left). Rejecting image - identity cannot be compromised.`);
        // Don't return - continue to next attempt or fail
        if (bestScore < MINIMUM_SIMILARITY_SCORE && !bestImageUrl) {
          bestImageUrl = imageUrl; // Save for score tracking but don't accept
          bestScore = 0; // Unknown score - treat as unvalidated
        }
        continue;
      }
      
      if (isCollab && influencerIds && influencerIds.length > 1) {
        // COLLAB: Validate EACH influencer INDIVIDUALLY
        console.log(`[generateImageWithValidation] Collab mode: validating ${influencerAnchors.length} influencers individually`);
        
        let allPassed = true;
        let minScore = 1.0;
        let validatedCount = 0;
        lastFailedNames = [];
        
        for (let i = 0; i < influencerAnchors.length; i++) {
          if (!influencerAnchors[i]) continue;
          
          // Check time before each validation call
          if (timeRemainingMs() < 20_000) {
            console.warn(`[generateImageWithValidation] ⏱ Time budget tight, skipping remaining validations - marking as FAILED (identity is non-negotiable)`);
            allPassed = false;
            // Mark all unvalidated influencers as failed
            for (let j = i; j < influencerAnchors.length; j++) {
              if (influencerAnchors[j]) {
                const unvalidatedName = influencerNames[j] || `Influencer ${j+1}`;
                lastFailedNames.push(unvalidatedName);
                console.warn(`[generateImageWithValidation] ✗ ${unvalidatedName} NOT VALIDATED (time budget)`);
              }
            }
            break;
          }
          
          const name = influencerNames[i] || `Influencer ${i+1}`;
          const validation = await validateSingleInfluencer(
            imageUrl, 
            influencerAnchors[i], 
            name,
            influencerIds[i],
            supabase
          );
          
          validatedCount++;
          
          if (validation.score < minScore) {
            minScore = validation.score;
          }
          
          if (validation.score < MINIMUM_SIMILARITY_SCORE) {
            allPassed = false;
            lastFailedNames.push(name);
            console.warn(`[generateImageWithValidation] ✗ ${name} FAILED with score ${validation.score.toFixed(2)}: ${validation.reason}`);
          } else {
            console.log(`[generateImageWithValidation] ✓ ${name} PASSED with score ${validation.score.toFixed(2)}`);
          }
        }
        
        // SAFETY: If not all influencers were validated, treat as failure
        const totalAnchors = influencerAnchors.filter(a => !!a).length;
        if (validatedCount < totalAnchors) {
          allPassed = false;
          console.warn(`[generateImageWithValidation] ✗ Only ${validatedCount}/${totalAnchors} influencers validated - marking as FAILED`);
        }
        
        lastScore = minScore;
        
        // Track best
        if (minScore > bestScore) {
          bestScore = minScore;
          bestImageUrl = imageUrl;
        }
        
        if (allPassed) {
          console.log(`[generateImageWithValidation] ✓ ALL influencers PASSED (min score: ${minScore.toFixed(2)}) on attempt ${attempts}`);
          return { imageUrl, attempts, finalScore: minScore };
        }
        
        console.warn(`[generateImageWithValidation] ✗ Collab validation FAILED: ${lastFailedNames.join(', ')} did not pass (min score: ${minScore.toFixed(2)})`);
      } else {
        // SINGLE influencer: Use original combined validation
        const validation = await validateSimilarity(imageUrl, influencerAnchors, influencerIds, supabase);
        lastScore = validation.score;
        
        if (validation.score > bestScore) {
          bestScore = validation.score;
          bestImageUrl = imageUrl;
        }
        
        if (validation.score >= MINIMUM_SIMILARITY_SCORE) {
          console.log(`[generateImageWithValidation] ✓ PASSED with score ${validation.score.toFixed(2)} on attempt ${attempts}`);
          return { imageUrl, attempts, finalScore: validation.score };
        }
        
        console.warn(`[generateImageWithValidation] ✗ FAILED with score ${validation.score.toFixed(2)}: ${validation.reason}`);
      }
    } catch (error) {
      console.error(`[generateImageWithValidation] Error on attempt ${attempts}:`, error);
      if (attempts >= MAX_GENERATION_ATTEMPTS) {
        // Only return if we have a VALIDATED image above threshold
        if (bestImageUrl && bestScore >= MINIMUM_SIMILARITY_SCORE) {
          return { imageUrl: bestImageUrl, attempts, finalScore: bestScore };
        }
        throw error;
      }
    }
  }
  
  // All validation attempts failed - NEVER return an unvalidated image
  // Identity is the heart of the platform
  if (bestImageUrl && bestScore >= MINIMUM_SIMILARITY_SCORE) {
    return { imageUrl: bestImageUrl, attempts: MAX_GENERATION_ATTEMPTS, finalScore: bestScore };
  }
  
  const failInfo = lastFailedNames.length > 0 
    ? ` Influenciadores que falharam: ${lastFailedNames.join(', ')}.`
    : '';
  throw new Error(`Falha na validação de identidade após ${attempts} tentativas (score mínimo: ${lastScore.toFixed(2)}).${failInfo} A imagem gerada não se parece suficientemente com o(s) influenciador(es) de referência.`);
}

async function generateImageRaw(
  prompt: string, 
  aspectRatio: string,
  influencerAnchors: string[],
  brandAssets?: string[],
  _internalRetry: number = 0
): Promise<string> {
  // Build message content - ANCHOR PHOTOS FIRST (critical for identity)
  const messageContent: any[] = [];
  
  // Add influencer anchor photos FIRST as primary visual references
  for (const anchorUrl of influencerAnchors) {
    if (anchorUrl && isSupportedImageFormat(anchorUrl)) {
      messageContent.push({
        type: "image_url",
        image_url: { url: anchorUrl }
      });
      if (_internalRetry === 0) {
        console.log(`[generateImageRaw] Added influencer anchor: ${anchorUrl.substring(0, 80)}...`);
      }
    }
  }

  // Add brand assets as secondary references (convert unsupported formats to base64)
  if (brandAssets && brandAssets.length > 0) {
    const supportedAssets = brandAssets.filter(url => isSupportedImageFormat(url));
    if (_internalRetry === 0) {
      console.log(`[generateImageRaw] Filtering brand assets: ${brandAssets.length} total, ${supportedAssets.length} supported`);
    }
    
    for (const assetUrl of supportedAssets.slice(0, 3)) {
      // Check if the URL has an unsupported extension that needs conversion to data URL
      const lowerUrl = assetUrl.toLowerCase();
      const needsConversion = ['.avif', '.svg', '.bmp', '.tiff', '.tif', '.heic', '.heif']
        .some(ext => lowerUrl.includes(ext));
      
      if (needsConversion) {
        try {
          if (_internalRetry === 0) {
            console.log(`[generateImageRaw] Converting unsupported format to base64: ${assetUrl.substring(0, 80)}...`);
          }
          const imgResponse = await fetch(assetUrl);
          if (imgResponse.ok) {
            const arrayBuffer = await imgResponse.arrayBuffer();
            const uint8Array = new Uint8Array(arrayBuffer);
            let binary = '';
            for (let i = 0; i < uint8Array.length; i++) {
              binary += String.fromCharCode(uint8Array[i]);
            }
            const base64 = btoa(binary);
            // Use image/png as safe fallback MIME type
            const dataUrl = `data:image/png;base64,${base64}`;
            messageContent.push({
              type: "image_url",
              image_url: { url: dataUrl }
            });
          } else {
            console.warn(`[generateImageRaw] Failed to fetch asset for conversion: ${imgResponse.status}`);
          }
        } catch (convErr) {
          console.warn(`[generateImageRaw] Error converting asset:`, convErr);
        }
      } else {
        messageContent.push({
          type: "image_url",
          image_url: { url: assetUrl }
        });
      }
    }
  }
  
  // On internal retry, add stronger image generation instruction
  const retryHint = _internalRetry > 0 
    ? `\n\nIMPORTANT: You MUST output an IMAGE. Do NOT respond with text only. Generate a photorealistic image.\n` 
    : '';
  
  // Add the text prompt AFTER all image references
  messageContent.push({
    type: "text",
    text: `Generate a high-quality social media image. Aspect ratio: ${aspectRatio}. 

CRITICAL: The first ${influencerAnchors.length} image(s) are ANCHOR PHOTOS of the influencer(s) you MUST recreate. 
Match their exact facial features, identity, gender, and age. Do NOT use generic models.
${retryHint}
${prompt}`
  });

  // Map aspect ratio for the API
  const aspectRatioMap: Record<string, string> = {
    "1:1": "1:1",
    "4:5": "3:4",
    "9:16": "9:16"
  };
  const apiAspectRatio = aspectRatioMap[aspectRatio] || "1:1";

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "google/gemini-3-pro-image-preview",
      messages: [
        {
          role: "user",
          content: messageContent
        }
      ],
      modalities: ["image", "text"],
      image_generation_config: {
        aspect_ratio: apiAspectRatio
      },
      // Vary temperature on retry to increase chance of image output
      ..._internalRetry > 0 ? { temperature: 0.9 + (_internalRetry * 0.1) } : {}
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Image generation failed: ${errorText}`);
  }

  const data = await response.json();
  
  // Extract image from the response - try multiple known formats
  const message = data.choices?.[0]?.message;
  let base64Url = "";
  
  // Format 1: message.images array (primary - Lovable gateway format)
  const images = message?.images;
  if (images && images.length > 0) {
    base64Url = images[0].image_url?.url || "";
  }
  
  // Format 2: message.content with inline_data or image_url parts (Gemini native)
  if (!base64Url && message?.content) {
    if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part.type === "image_url" && part.image_url?.url) {
          base64Url = part.image_url.url;
          break;
        }
        if (part.inline_data?.data) {
          base64Url = `data:${part.inline_data.mime_type || 'image/png'};base64,${part.inline_data.data}`;
          break;
        }
      }
    }
  }
  
  if (!base64Url) {
    // INTERNAL RETRY: If Gemini returned text-only, retry once internally without wasting a validation attempt
    if (_internalRetry < 2) {
      console.warn(`[generateImageRaw] No image on internal attempt ${_internalRetry + 1}, retrying immediately...`);
      return generateImageRaw(prompt, aspectRatio, influencerAnchors, brandAssets, _internalRetry + 1);
    }
    
    const messageKeys = message ? Object.keys(message) : [];
    const contentPreview = typeof message?.content === 'string' 
      ? message.content.substring(0, 200) 
      : JSON.stringify(message?.content)?.substring(0, 200);
    console.error(`[generateImageRaw] No image after ${_internalRetry + 1} internal retries. Keys: ${messageKeys.join(', ')}. Preview: ${contentPreview}`);
    throw new Error("No image generated in response");
  }
  
  if (!base64Url.startsWith('data:image')) {
    console.error(`[generateImageRaw] Invalid image format. Starts with: ${base64Url.substring(0, 30)}`);
    throw new Error("Invalid image data received");
  }
  
  // Upload base64 image to storage bucket
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  
  const matches = base64Url.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) {
    throw new Error("Failed to parse base64 image data");
  }
  
  const imageType = matches[1];
  const base64Data = matches[2];
  const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
  
  const timestamp = Date.now();
  const randomId = crypto.randomUUID().slice(0, 8);
  const fileName = `campaign-assets/${timestamp}-${randomId}.${imageType}`;
  
  const { error: uploadError } = await supabaseAdmin
    .storage
    .from('visual-assets')
    .upload(fileName, imageBuffer, {
      contentType: `image/${imageType}`,
      upsert: false
    });
  
  if (uploadError) {
    console.error('[generateImageRaw] Storage upload failed:', uploadError);
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }
  
  const { data: urlData } = supabaseAdmin
    .storage
    .from('visual-assets')
    .getPublicUrl(fileName);
  
  console.log(`[generateImageRaw] Uploaded to storage: ${urlData.publicUrl}`);
  return urlData.publicUrl;
}

// Wrapper function to maintain existing interface
async function generateImage(
  prompt: string, 
  aspectRatio: string,
  influencerAnchors: string[],
  influencerNames: string[],
  brandAssets?: string[],
  influencerIds?: string[],
  supabase?: any
): Promise<string> {
  const result = await generateImageWithValidation(prompt, aspectRatio, influencerAnchors, influencerNames, brandAssets, influencerIds, supabase);
  console.log(`[generateImage] Final result: ${result.attempts} attempt(s), score: ${result.finalScore.toFixed(2)}`);
  return result.imageUrl;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Reset time budget for this request
    functionStartTime = Date.now();
    // Validate auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Verify caller
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get brand client for this user
    const { data: brandClient } = await supabase
      .from('brand_clients')
      .select('id, name')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!brandClient) {
      return new Response(JSON.stringify({ error: 'Not a brand client' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const body: GeneratePreviewRequest = await req.json();
    const { 
      campaign_id, 
      asset_id,
      format, 
      campaign_prompt, 
      influencer_ids,
      influencer_data,
      brand_assets,
      regenerate_visual,
      regenerate_text
    } = body;

    if (!influencer_ids?.length || !influencer_data?.length) {
      return new Response(JSON.stringify({ error: 'influencer_ids and influencer_data are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const isCollab = influencer_ids.length > 1;
    const primaryInfluencerId = influencer_ids[0];
    const requestedInfluencerNames = influencer_data.map((i: any) => i.name);

    console.log(`[generate-internal-campaign-preview] User ${user.id} generating preview for campaign ${campaign_id}`);
    console.log(`[generate-internal-campaign-preview] Collab mode: ${isCollab}, Influencers: ${requestedInfluencerNames.join(', ')}`);
    console.log(`[generate-internal-campaign-preview] Assets count: ${brand_assets?.length || 0}`);

    // Build deterministic map by influencer id (never trust incoming array order)
    const influencerInputById = new Map<string, any>(
      (influencer_data || []).map((d: any) => [d.id, d])
    );

    // Verify all influencers belong to this brand client AND fetch their anchor photos
    // CRITICAL: Use parallel arrays that are ALWAYS the same length and SAME order as influencer_ids
    // Never skip entries - if an influencer has no anchor, REJECT the request
    const influencerAnchors: string[] = [];
    const influencerNames: string[] = [];
    const enrichedInfluencerData: InfluencerData[] = [];
    
    for (const infId of influencer_ids) {
      // Check ownership: either direct brand_client_id OR via influencer_clients table
      const { data: influencer, error: infError } = await supabase
        .from('influencers')
        .select('id, name, handle, gender, brand_client_id, anchor_face_url, identity_reference_url')
        .eq('id', infId)
        .maybeSingle();

      if (infError || !influencer) {
        return new Response(JSON.stringify({ error: `Influencer ${infId} not found` }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Verify ownership: direct field OR influencer_clients association
      const isDirectOwner = influencer.brand_client_id === brandClient.id;
      let isAssociatedOwner = false;
      if (!isDirectOwner) {
        const { data: association } = await supabase
          .from('influencer_clients')
          .select('id')
          .eq('influencer_id', infId)
          .eq('client_id', brandClient.id)
          .maybeSingle();
        isAssociatedOwner = !!association;
      }

      if (!isDirectOwner && !isAssociatedOwner) {
        return new Response(JSON.stringify({ error: `Influencer ${infId} not owned by your brand` }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      
      // Get anchor URL (priority: anchor_face_url > identity_reference_url)
      const anchorUrl = influencer.anchor_face_url || influencer.identity_reference_url;
      
      // CRITICAL: Every influencer MUST have an anchor photo for identity validation
      if (!anchorUrl) {
        console.error(`[generate-internal-campaign-preview] BLOCKED: Influencer ${influencer.name} (${infId}) has NO anchor photo`);
        return new Response(JSON.stringify({ 
          error: `${influencer.name} não possui foto âncora`,
          message: `O influenciador ${influencer.name} precisa ter uma foto âncora definida antes de gerar conteúdo. Vá até o perfil e gere ou faça upload de uma foto âncora.`
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      
      // ALWAYS push - arrays stay aligned with influencer_ids
      influencerAnchors.push(anchorUrl);
      influencerNames.push(influencer.name);
      console.log(`[generate-internal-campaign-preview] Influencer ${influencer.name} anchor [${influencerAnchors.length - 1}]: ${anchorUrl.substring(0, 60)}...`);
      
      // Enrich influencer data in the exact influencer_ids order
      const originalData = influencerInputById.get(infId);
      enrichedInfluencerData.push({
        name: influencer.name,
        handle: influencer.handle,
        persona: originalData?.persona ?? null,
        action: originalData?.action ?? null,
        expression: originalData?.expression ?? null,
        gender: influencer.gender || originalData?.gender,
        anchor_face_url: anchorUrl
      });
    }
    
    // SAFETY CHECK: arrays must be exactly aligned
    if (
      influencerAnchors.length !== influencer_ids.length ||
      influencerNames.length !== influencer_ids.length ||
      enrichedInfluencerData.length !== influencer_ids.length
    ) {
      console.error(`[generate-internal-campaign-preview] FATAL: Array length mismatch! anchors=${influencerAnchors.length}, names=${influencerNames.length}, data=${enrichedInfluencerData.length}, ids=${influencer_ids.length}`);
      return new Response(JSON.stringify({ error: 'Erro interno de alinhamento de identidade. Tente novamente.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check credits before generating (still just 1 credit per piece)
    const now = new Date();
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const { data: creditBalance } = await supabase.rpc('get_brand_credit_balance', {
      _brand_client_id: brandClient.id,
      _credit_type: 'internal_asset',
      _cycle_key: cycleKey
    });

    if ((creditBalance || 0) <= 0) {
      return new Response(JSON.stringify({ 
        error: 'Créditos insuficientes',
        message: 'Você não tem créditos de artes internas disponíveis neste ciclo'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Determine aspect ratio based on format
    let aspectRatio = '1:1';
    if (format === 'story' || format === 'reels') {
      aspectRatio = '9:16';
    } else if (format === 'feed_4_5') {
      aspectRatio = '4:5';
    } else if (format === 'feed_1_1') {
      aspectRatio = '1:1';
    }

    let imageUrl = '';
    let captionText = '';

    // Build the collab-aware image prompt with enriched data (includes identity rules)
    const identityPrompt = buildIdentityPrompt(enrichedInfluencerData);
    const baseImagePrompt = buildCollabImagePrompt(campaign_prompt, enrichedInfluencerData, brand_assets || []);
    const imagePrompt = identityPrompt + baseImagePrompt;

    // Check if we're updating an existing asset
    if (asset_id) {
      const { data: existingAsset } = await supabase
        .from('campaign_assets')
        .select('*')
        .eq('id', asset_id)
        .eq('brand_client_id', brandClient.id)
        .maybeSingle();

      if (!existingAsset) {
        return new Response(JSON.stringify({ error: 'Asset not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Check retry limits
      if (regenerate_visual && existingAsset.retries_visual >= 2) {
        return new Response(JSON.stringify({ 
          error: 'Limite de refazer arte atingido',
          message: 'Você já utilizou as 2 tentativas de refazer a arte'
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      if (regenerate_text && existingAsset.retries_text >= 2) {
        return new Response(JSON.stringify({ 
          error: 'Limite de refazer texto atingido',
          message: 'Você já utilizou as 2 tentativas de refazer o texto'
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Regenerate what's needed
      if (regenerate_visual) {
        imageUrl = await generateImage(imagePrompt, aspectRatio, influencerAnchors, influencerNames, brand_assets || [], influencer_ids, supabase);
      } else {
        imageUrl = existingAsset.image_url;
      }

      if (regenerate_text) {
        captionText = await generateCaption(campaign_prompt, enrichedInfluencerData[0], enrichedInfluencerData.slice(1), format, isCollab);
      } else {
        captionText = existingAsset.caption_text;
      }

      // Update asset
      const { data: updatedAsset, error: updateError } = await supabase
        .from('campaign_assets')
        .update({
          image_url: imageUrl,
          caption_text: captionText,
          retries_visual: regenerate_visual 
            ? existingAsset.retries_visual + 1 
            : existingAsset.retries_visual,
          retries_text: regenerate_text 
            ? existingAsset.retries_text + 1 
            : existingAsset.retries_text,
          updated_at: new Date().toISOString()
        })
        .eq('id', asset_id)
        .select()
        .single();

      if (updateError) {
        throw updateError;
      }

      return new Response(JSON.stringify({
        success: true,
        asset: updatedAsset,
        credits_remaining: creditBalance
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Generate new asset
    console.log(`[generate-internal-campaign-preview] Generating new ${isCollab ? 'collab ' : ''}image and caption`);
    console.log(`[generate-internal-campaign-preview] Using ${influencerAnchors.length} anchor(s) for identity`);
    
    // Generate in parallel
    const [generatedImageUrl, generatedCaption] = await Promise.all([
      generateImage(imagePrompt, aspectRatio, influencerAnchors, influencerNames, brand_assets || [], influencer_ids, supabase),
      generateCaption(campaign_prompt, enrichedInfluencerData[0], enrichedInfluencerData.slice(1), format, isCollab)
    ]);

    imageUrl = generatedImageUrl;
    captionText = generatedCaption;

    // Create new campaign_asset (using primary influencer for the record)
    const { data: newAsset, error: insertError } = await supabase
      .from('campaign_assets')
      .insert({
        campaign_id,
        influencer_id: primaryInfluencerId,
        brand_client_id: brandClient.id,
        format,
        aspect_ratio: aspectRatio,
        status: 'preview',
        image_url: imageUrl,
        caption_text: captionText,
        retries_text: 0,
        retries_visual: 0
      })
      .select()
      .single();

    if (insertError) {
      console.error('[generate-internal-campaign-preview] Insert error:', insertError);
      throw insertError;
    }

    // Insert all influencers into the junction table for collab tracking
    const assetInfluencerRecords = influencer_ids.map((infId, idx) => {
      const infData = influencerInputById.get(infId);
      return {
        campaign_asset_id: newAsset.id,
        influencer_id: infId,
        action_instruction: infData?.action || null,
        expression_instruction: infData?.expression || null,
        display_order: idx
      };
    });

    const { error: aiError } = await supabase
      .from('campaign_asset_influencers')
      .insert(assetInfluencerRecords);

    if (aiError) {
      console.error('[generate-internal-campaign-preview] Asset influencers insert error:', aiError);
      // Don't fail the request, just log
    }

    console.log(`[generate-internal-campaign-preview] Created asset ${newAsset.id}${isCollab ? ' (collab with ' + influencer_ids.length + ' influencers)' : ''}`);

    return new Response(JSON.stringify({
      success: true,
      asset: newAsset,
      credits_remaining: creditBalance,
      is_collab: isCollab,
      influencer_count: influencer_ids.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[generate-internal-campaign-preview] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
