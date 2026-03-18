import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// =====================================================
// PIPELINE CONFIGURATION - LEGACY ORIGINAL MODE
// =====================================================
// IDENTITY_PIPELINE_MODE controls the behavior:
// - "legacy_original": Original Bruno Loves mode (5 variations, simpler prompts, unified similarity)
// - "current": Current mode with stricter prompts (kept for reference)
// =====================================================

const IDENTITY_PIPELINE_MODE: "legacy_original" | "current" = "legacy_original";

// LEGACY ORIGINAL CONFIG (proven to work - Bruno Loves era)
const LEGACY_ORIGINAL_CONFIG = {
  SIMILARITY_THRESHOLD: 0.92,     // 92% floor
  MINIMUM_QUALITY_FLOOR: 0.92,    // ABSOLUTE MINIMUM - never accept below this
  TOTAL_VARIATIONS: 5,            // EXACTLY 5 variations (original behavior)
  MIN_REQUIRED_VARIATIONS: 5,     // Must generate ALL 5
  MIN_USABLE_VARIATIONS: 3,       // Minimum for "Usable" status (allows Content Factory)
  MAX_ATTEMPTS_PER_VARIATION: 3,  // Up to 3 attempts per variation
  GENERATION_MODEL: 'google/gemini-3-pro-image-preview',
  SIMILARITY_MODEL: 'google/gemini-2.5-flash', // Unified model for similarity
  // Retry settings for provider errors
  PROVIDER_RETRY_DELAYS_MS: [2000, 5000, 10000], // Exponential backoff
  // Job locking settings
  JOB_LOCK_TIMEOUT_MINUTES: 15, // Consider job stuck after 15 minutes
};

// CURRENT CONFIG (for reference - not used in legacy_original mode)
const CURRENT_CONFIG = {
  SIMILARITY_THRESHOLD: 0.92,
  MINIMUM_QUALITY_FLOOR: 0.92,    // ABSOLUTE MINIMUM - same as legacy
  TOTAL_VARIATIONS: 6,
  MIN_REQUIRED_VARIATIONS: 6,
  MIN_USABLE_VARIATIONS: 3,
  MAX_ATTEMPTS_PER_VARIATION: 3,
  GENERATION_MODEL: 'google/gemini-3-pro-image-preview',
  SIMILARITY_MODEL: 'google/gemini-2.5-flash',
  PROVIDER_RETRY_DELAYS_MS: [2000, 5000, 10000],
  JOB_LOCK_TIMEOUT_MINUTES: 15,
};

// Get active config based on pipeline mode
const CONFIG = IDENTITY_PIPELINE_MODE === "legacy_original" ? LEGACY_ORIGINAL_CONFIG : CURRENT_CONFIG;

console.log(`[identity] pipeline_mode=${IDENTITY_PIPELINE_MODE}`);
console.log(`[identity] config=${JSON.stringify(CONFIG)}`);

// =====================================================
// ERROR CODES FOR STRUCTURED LOGGING
// =====================================================
type ErrorCode = 
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR'
  | 'STORAGE_UPLOAD_FAIL'
  | 'SIMILARITY_NO_FACE'
  | 'SIMILARITY_MULTI_FACE'
  | 'SIMILARITY_BELOW_THRESHOLD'
  | 'SIMILARITY_WRONG_PERSON'
  | 'JOB_LOCKED'
  | 'JOB_TIMEOUT'
  | 'DB_WRITE_FAIL'
  | 'ANCHOR_GENERATION_FAIL'
  | 'SECOND_OPINION_REJECTED'
  | 'UNKNOWN';

interface StructuredError {
  code: ErrorCode;
  message: string;
  variation_index?: number;
  attempt?: number;
  elapsed_ms?: number;
  score?: number;
  stack?: string;
}

// Helper to create structured errors
function createStructuredError(
  code: ErrorCode,
  message: string,
  extra?: Partial<Omit<StructuredError, 'code' | 'message'>>
): StructuredError {
  return { code, message, ...extra };
}

// =====================================================
// GENDER DETECTION
// =====================================================
function detectGender(name: string): 'Male' | 'Female' | 'Unknown' {
  const firstName = name.split(' ')[0].toLowerCase();
  
  const femaleNames = ['maria', 'ana', 'julia', 'camila', 'fernanda', 'larissa', 'beatriz', 'amanda', 'leticia', 'bruna', 'jessica', 'patricia', 'carol', 'carolina', 'mariana', 'gabriela', 'rafaela', 'daniela', 'isabela', 'vitoria', 'natalia', 'sarah', 'emily', 'emma', 'olivia', 'sophia', 'ava', 'isabella', 'mia', 'luna', 'bianca', 'laura', 'helena', 'valentina', 'alice', 'clara', 'sofia', 'vanessa', 'renata', 'paula'];
  const maleNames = ['joao', 'jose', 'pedro', 'lucas', 'carlos', 'rafael', 'gabriel', 'daniel', 'bruno', 'felipe', 'thiago', 'matheus', 'rodrigo', 'gustavo', 'andre', 'marcos', 'fernando', 'william', 'james', 'john', 'michael', 'david', 'robert', 'chris', 'alex', 'leonardo', 'miguel', 'arthur', 'bernardo', 'heitor', 'enzo', 'luca', 'leo'];
  
  if (femaleNames.includes(firstName)) return 'Female';
  if (maleNames.includes(firstName)) return 'Male';
  
  const femaleEndings = ['a', 'ia', 'ina', 'inha', 'ela', 'ice', 'ine', 'isa', 'issa', 'ete'];
  const maleEndings = ['o', 'os', 'ão', 'io', 'er', 'on', 'us'];
  
  for (const ending of femaleEndings) {
    if (firstName.endsWith(ending) && firstName.length > 3) return 'Female';
  }
  for (const ending of maleEndings) {
    if (firstName.endsWith(ending) && firstName.length > 2) return 'Male';
  }
  
  return 'Unknown';
}

// =====================================================
// PROMPT GENERATION - LEGACY ORIGINAL TEMPLATES
// =====================================================
function generateAnchorPrompt(
  gender: string, 
  niche: string, 
  name: string,
  visualGuidelines?: string | null
): string {
  const genderTerm = gender === 'Female' ? 'woman' : gender === 'Male' ? 'man' : 'person';
  const firstName = name.split(' ')[0];
  
  let ageRange = '25-35';
  if (niche === 'Parenthood') ageRange = '28-42';
  if (niche === 'Fitness') ageRange = '22-35';
  if (niche === 'Food') ageRange = '25-40';
  if (niche === 'Fashion') ageRange = '20-32';
  if (niche === 'Wellness') ageRange = '28-42';
  
  const nicheStyles: Record<string, string> = {
    Food: "casual kitchen-appropriate attire, warm and inviting presence",
    Fitness: "athletic wear, fit and healthy appearance",
    Parenthood: "comfortable casual clothes, warm nurturing presence",
    Fashion: "trendy stylish outfit, fashion-forward appearance",
    Lifestyle: "effortlessly casual modern look",
    Beauty: "polished appearance, radiant skin",
    Travel: "adventurous casual traveler style",
    Tech: "modern smart casual look",
    Business: "professional smart casual attire",
    Wellness: "serene elegant appearance, calm presence",
  };
  
  const style = visualGuidelines || nicheStyles[niche] || "casual modern style";

  return `FACIAL IDENTITY ANCHOR - Create a UNIQUE realistic ${genderTerm} named ${firstName}:

CRITICAL - THIS IS THE MASTER FACIAL IDENTITY:
- Age: ${ageRange} years old
- Gender: ${gender}
- This creates the PERMANENT facial identity for this influencer
- ALL future images must clone THIS EXACT face

SHOT TYPE: CLOSE-UP PORTRAIT
- Frame from shoulders up, face filling most of the image
- Direct eye contact with camera
- Soft natural lighting on face
- Clean neutral background
- Focus on facial features and expression

STYLE: ${style}

UNIQUE DEFINING FEATURES (AI MUST CREATE AND LOCK):
- Specific face shape (round, oval, square, heart-shaped)
- Specific eye color and shape
- Specific nose shape and size
- Specific lip shape and proportions
- Specific hairstyle and hair color
- Specific skin tone and texture
- Any unique features (freckles, dimples, beauty marks)

OUTPUT: Professional headshot portrait, looking at camera, natural expression, soft natural lighting, high quality photo.

This face becomes the IMMUTABLE identity template.`;
}

// LEGACY ORIGINAL VARIATION PROMPT - Simpler, context-based identity
function generateVariationPrompt(
  variationIndex: number, 
  gender: string, 
  niche: string,
  attemptNumber: number = 1
): string {
  // 5 variation scenarios (original behavior)
  const scenarios = [
    { scene: "cozy home interior with soft window light", expression: "warm genuine smile", framing: "medium shot, waist up" },
    { scene: "beautiful outdoor park with golden hour lighting", expression: "friendly approachable look", framing: "full body lifestyle" },
    { scene: "modern professional workspace with clean background", expression: "confident focused expression", framing: "upper body portrait" },
    { scene: "stylish lifestyle setting matching their niche", expression: "enthusiastic engaging expression", framing: "three-quarter body" },
    { scene: "candid street or cafe moment", expression: "natural joyful laughing", framing: "environmental portrait" },
  ];
  
  const scenario = scenarios[variationIndex % scenarios.length];
  const genderTerm = gender === 'Female' ? 'woman' : gender === 'Male' ? 'man' : 'person';
  
  // LEGACY ORIGINAL: Simpler prompt without FORENSIC language
  const retryNote = attemptNumber > 1 
    ? `(Retry ${attemptNumber} - match the reference face more carefully)\n\n`
    : '';
  
  return `${retryNote}SAME PERSON - NEW PHOTO

REFERENCE IMAGE = THE EXACT PERSON TO RECREATE
Create a new high-quality photo of this SAME ${genderTerm}.

IDENTITY (MUST MATCH REFERENCE):
- Same face shape and bone structure
- Same eyes (color, shape, spacing)
- Same nose (shape, size)
- Same lips (shape, proportions)
- Same skin tone
- Same hair color and style
- Same age appearance

NEW SCENE:
- Setting: ${scenario.scene}
- Expression: ${scenario.expression}  
- Framing: ${scenario.framing}
- Context: ${niche} content creator

QUALITY:
- Professional photography
- Natural lighting
- Magazine-quality clean photo
- Sharp and clear

FORBIDDEN: Different person, different face features, multiple people, text, watermarks, low quality.

OUTPUT: High quality photo of THE SAME PERSON in a new setting.`;
}

function generateNegativePrompt(): string {
  return "different person, different face, different identity, cartoon, anime, 3D render, CGI, plastic skin, oversaturated, multiple people, text overlay, watermark, logo, deformed, extra fingers, different ethnicity, different age, low quality, blurry, grainy, noisy, pixelated";
}

// =====================================================
// IMAGE GENERATION WITH PROVIDER RETRY
// =====================================================
interface GenerationResult {
  success: boolean;
  imageData: string | null;
  error?: StructuredError;
}

async function generateImageWithRetry(
  lovableApiKey: string, 
  prompt: string, 
  referenceImageUrl?: string
): Promise<GenerationResult> {
  const retryDelays = CONFIG.PROVIDER_RETRY_DELAYS_MS || [2000, 5000, 10000];
  let lastError: StructuredError | undefined;
  
  for (let retryAttempt = 0; retryAttempt <= retryDelays.length; retryAttempt++) {
    try {
      console.log(`[identity] provider/model=${CONFIG.GENERATION_MODEL} (attempt ${retryAttempt + 1})`);
      console.log(`[identity] prompt_hash=${hashString(prompt)}`);
      
      const messages: any[] = [];
      
      if (referenceImageUrl) {
        messages.push({
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: referenceImageUrl }
            },
            {
              type: 'text',
              text: prompt
            }
          ]
        });
      } else {
        messages.push({ role: 'user', content: prompt });
      }

      const startTime = Date.now();
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: CONFIG.GENERATION_MODEL,
          messages,
          modalities: ['image', 'text']
        }),
      });
      const elapsed = Date.now() - startTime;

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        console.error(`[BuildIdentityPack] AI API error: ${aiResponse.status} - ${errorText}`);
        
        lastError = createStructuredError(
          aiResponse.status >= 500 ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
          `AI API error: ${aiResponse.status}`,
          { elapsed_ms: elapsed }
        );
        
        // Retry on provider errors (5xx)
        if (aiResponse.status >= 500 && retryAttempt < retryDelays.length) {
          console.log(`[identity] Provider error, retrying in ${retryDelays[retryAttempt]}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelays[retryAttempt]));
          continue;
        }
        
        return { success: false, imageData: null, error: lastError };
      }

      const aiData = await aiResponse.json();
      const imageData = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
      
      if (!imageData) {
        return { 
          success: false, 
          imageData: null, 
          error: createStructuredError('PROVIDER_ERROR', 'No image data in response', { elapsed_ms: elapsed })
        };
      }
      
      return { success: true, imageData };
      
    } catch (error) {
      console.error('[BuildIdentityPack] Image generation error:', error);
      lastError = createStructuredError(
        'PROVIDER_ERROR',
        error instanceof Error ? error.message : 'Unknown error',
        { stack: error instanceof Error ? error.stack?.substring(0, 500) : undefined }
      );
      
      // Retry on network errors
      if (retryAttempt < retryDelays.length) {
        console.log(`[identity] Network error, retrying in ${retryDelays[retryAttempt]}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryDelays[retryAttempt]));
        continue;
      }
    }
  }
  
  return { success: false, imageData: null, error: lastError };
}

// Legacy function for backwards compatibility
async function generateImage(
  lovableApiKey: string, 
  prompt: string, 
  referenceImageUrl?: string
): Promise<string | null> {
  const result = await generateImageWithRetry(lovableApiKey, prompt, referenceImageUrl);
  return result.imageData;
}

// Simple hash for logging
function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).substring(0, 8);
}

async function uploadImage(
  supabase: any, 
  imageData: string, 
  influencerId: string, 
  imageName: string
): Promise<string | null> {
  try {
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    
    const fileName = `identity-packs/${influencerId}/${imageName}-${Date.now()}.png`;
    
    const { error: uploadError } = await supabase.storage
      .from('visual-assets')
      .upload(fileName, imageBuffer, {
        contentType: 'image/png',
        upsert: true
      });

    if (uploadError) {
      console.error('[BuildIdentityPack] Upload error:', uploadError);
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from('visual-assets')
      .getPublicUrl(fileName);
    
    return publicUrlData.publicUrl;
  } catch (error) {
    console.error('[BuildIdentityPack] Upload error:', error);
    return null;
  }
}

// =====================================================
// DATA URL CONVERSION - Convert unsupported URL formats to data URLs
// Gemini accepts data URLs but rejects HEIC/TIFF URLs
// =====================================================
async function ensureCompatibleFormat(imageUrl: string): Promise<string> {
  // Check if it's already a data URL
  if (imageUrl.startsWith('data:')) {
    console.log('[FormatConversion] Already data URL');
    return imageUrl;
  }
  
  // Check if format is unsupported by Gemini (HEIC, TIFF, etc.)
  const urlLower = imageUrl.toLowerCase();
  const unsupportedFormats = ['.heic', '.heif', '.tiff', '.tif', '.bmp', '.webp'];
  const needsConversion = unsupportedFormats.some(ext => urlLower.includes(ext));
  
  if (!needsConversion) {
    console.log('[FormatConversion] Format supported, using URL directly');
    return imageUrl;
  }
  
  console.log('[FormatConversion] ⚠️ Unsupported format detected - converting to data URL');
  
  try {
    // Download and convert to data URL
    const response = await fetch(imageUrl);
    if (!response.ok) {
      console.error('[FormatConversion] Download failed:', response.status);
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    
    const imageBlob = await response.blob();
    const arrayBuffer = await imageBlob.arrayBuffer();
    
    // Convert to base64
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      binary += String.fromCharCode(...chunk);
    }
    const base64 = btoa(binary);
    
    // Use image/jpeg as fallback MIME type (Gemini can handle it)
    const mimeType = imageBlob.type || 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64}`;
    
    console.log(`[FormatConversion] ✅ Converted to data URL (size: ${(arrayBuffer.byteLength / 1024).toFixed(1)}KB)`);
    
    return dataUrl;
  } catch (error) {
    console.error('[FormatConversion] ❌ Conversion failed:', error);
    // Throw error - don't try to use incompatible URL
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(`Format conversion failed: ${errorMessage}`);
  }
}

// =====================================================
// FACE SIMILARITY SCORING - UNIFIED (gemini-2.5-flash, 5 features, no penalties)
// =====================================================
interface SimilarityResult {
  score: number;
  same_person: boolean;
  instant_recognition: boolean;
  no_doubt: boolean;
  feature_scores: Record<string, number>;
  analysis: string;
  face_detected_anchor: boolean;
  face_detected_candidate: boolean;
  number_of_faces_candidate: number;
}

async function scoreFaceSimilarity(
  lovableApiKey: string,
  anchorImageUrl: string,
  candidateImageUrl: string
): Promise<SimilarityResult> {
  const defaultResult: SimilarityResult = {
    score: 0,
    same_person: false,
    instant_recognition: false,
    no_doubt: false,
    feature_scores: {},
    analysis: 'Error during analysis',
    face_detected_anchor: false,
    face_detected_candidate: false,
    number_of_faces_candidate: 0
  };

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: CONFIG.SIMILARITY_MODEL, // gemini-2.5-flash (unified)
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: anchorImageUrl } },
              { type: 'image_url', image_url: { url: candidateImageUrl } },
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
      
      console.log(`[identity] DIGITAL TWIN CHECK: score=${finalScore.toFixed(2)} same_person=${same_person} instant_recognition=${instant_recognition} no_doubt=${no_doubt}${rejection_reason ? ` rejection=${rejection_reason}` : ''}`);
      
      return {
        score: finalScore,
        same_person,
        instant_recognition,
        no_doubt,
        feature_scores: result.feature_scores || {},
        analysis: result.analysis || 'No analysis',
        face_detected_anchor: result.face_detected_anchor !== false,
        face_detected_candidate: result.face_detected_candidate !== false,
        number_of_faces_candidate: result.number_of_faces_candidate || 1
      };
    } catch (parseError) {
      console.error('[FaceSimilarity] Parse error:', content.substring(0, 200));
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

// =====================================================
// SECOND OPINION CHECK - For borderline scores (0.92-0.94)
// =====================================================
async function getSecondOpinion(
  lovableApiKey: string,
  anchorImageUrl: string,
  candidateImageUrl: string
): Promise<{ same_person: boolean; confidence: number; reason: string }> {
  try {
    console.log('[identity] Running SECOND OPINION check for borderline score...');
    
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: CONFIG.SIMILARITY_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: anchorImageUrl } },
              { type: 'image_url', image_url: { url: candidateImageUrl } },
              {
                type: 'text',
                text: `CRITICAL IDENTITY VERIFICATION - SECOND OPINION

Look at these two images VERY CAREFULLY. 

Question: Is Image 2 definitely showing the EXACT SAME PERSON as Image 1?

BE STRICT. Check:
1. Bone structure of face - identical?
2. Eye shape and color - identical?
3. Nose shape - identical?
4. Lip shape - identical?
5. Overall facial proportions - identical?

A different person with similar features is NOT the same person.
Slight angle changes are OK if it's clearly the same face.

Respond ONLY with JSON:
{"same_person": true/false, "confidence": 0.0-1.0, "reason": "brief explanation"}`
              }
            ]
          }
        ],
        temperature: 0.05 // Very low temperature for consistency
      }),
    });

    if (!response.ok) {
      console.error('[SecondOpinion] API error:', response.status);
      return { same_person: true, confidence: 0.5, reason: 'api_error' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    
    try {
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      const result = JSON.parse(cleanContent);
      
      console.log(`[identity] second_opinion: same_person=${result.same_person} confidence=${result.confidence?.toFixed(2)} reason="${result.reason}"`);
      
      return {
        same_person: result.same_person === true,
        confidence: typeof result.confidence === 'number' ? result.confidence : 0.5,
        reason: result.reason || 'no_reason'
      };
    } catch (parseError) {
      console.error('[SecondOpinion] Parse error:', content);
      return { same_person: true, confidence: 0.5, reason: 'parse_error' };
    }
  } catch (error) {
    console.error('[SecondOpinion] Error:', error);
    return { same_person: true, confidence: 0.5, reason: 'error' };
  }
}

// =====================================================
// STRUCTURED ERROR LOGGING
// =====================================================
async function logIdentityPackError(
  supabase: any,
  influencerId: string,
  error: StructuredError,
  context: {
    jobId?: string;
    lastSuccessfulVariationCount: number;
    totalAttempts: number;
    pipelineMode: string;
  }
): Promise<void> {
  try {
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "Error",
      message: `Identity pack error: ${error.code} - ${error.message}`,
      payload: {
        action: 'IdentityPackFailed',
        error_code: error.code,
        error_detail: error.message,
        variation_index: error.variation_index,
        attempt: error.attempt,
        elapsed_ms: error.elapsed_ms,
        score: error.score,
        stack_trace: error.stack?.substring(0, 300),
        last_successful_variation_count: context.lastSuccessfulVariationCount,
        total_attempts: context.totalAttempts,
        pipeline_mode: context.pipelineMode,
        job_id: context.jobId
      }
    });
  } catch (logError) {
    console.error('[IdentityPackError] Failed to log error:', logError);
  }
}

// =====================================================
// AUDIT LOGGING
// =====================================================
async function logSimilarityAudit(
  supabase: any,
  auditEnabled: boolean,
  data: {
    influencerId: string;
    anchorFaceUrl: string;
    candidateImageUrl: string;
    result: SimilarityResult;
    thresholdUsed: number;
    decision: 'accepted' | 'rejected';
    rejectionReason?: string;
    sourceFunction: string;
    contentId?: string;
    jobId?: string;
  }
): Promise<void> {
  if (!auditEnabled) return;
  
  try {
    await supabase.from('identity_similarity_audit').insert({
      influencer_id: data.influencerId,
      anchor_face_url: data.anchorFaceUrl,
      candidate_image_url: data.candidateImageUrl,
      face_detected_anchor: data.result.face_detected_anchor,
      face_detected_candidate: data.result.face_detected_candidate,
      number_of_faces_detected_candidate: data.result.number_of_faces_candidate,
      embedding_model_name: CONFIG.SIMILARITY_MODEL,
      similarity_raw: data.result.score,
      similarity_final: data.result.score,
      feature_scores: data.result.feature_scores,
      threshold_used: data.thresholdUsed,
      decision: data.decision,
      rejection_reason: data.rejectionReason || null,
      source_function: data.sourceFunction,
      content_id: data.contentId || null,
      job_id: data.jobId || null,
      analysis_text: data.result.analysis
    });
  } catch (error) {
    console.error('[AuditLog] Failed to log similarity audit:', error);
  }
}

// =====================================================
// MAIN HTTP HANDLER
// =====================================================
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      influencerId, 
      regenerate, 
      useUploadedAnchor, 
      uploadedAnchorUrl,
      // Preview mode parameters
      previewMode,
      anchorPhotoUrl: previewAnchorUrl,
      gender: previewGender,
      niche: previewNiche,
      name: previewName,
      maxVariations
    } = await req.json().catch(() => ({}));

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY is required for Identity Pack generation");
    }

    // =====================================================
    // PREVIEW MODE - Generate variations without DB persistence
    // =====================================================
    if (previewMode && previewAnchorUrl) {
      console.log(`[BuildIdentityPack] PREVIEW MODE for: ${previewName || 'Unknown'}`);
      
      const previewVariations: Array<{ url: string; similarity_score?: number }> = [];
      const targetCount = maxVariations || 4;
      const detectedGender = previewGender || detectGender(previewName || 'User');
      const detectedNiche = previewNiche || 'Lifestyle';
      
      for (let i = 0; i < targetCount; i++) {
        console.log(`[BuildIdentityPack] Preview variation ${i + 1}/${targetCount}`);
        
        const prompt = generateVariationPrompt(i, detectedGender, detectedNiche, 1);
        
        const imageData = await generateImage(
          lovableApiKey,
          prompt,
          previewAnchorUrl
        );
        
        if (imageData) {
          const tempFileName = `identity-packs/preview/${Date.now()}-${i}.png`;
          const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
          const imageBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
          
          const { error: uploadError } = await supabase.storage
            .from('visual-assets')
            .upload(tempFileName, imageBuffer, {
              contentType: 'image/png',
              upsert: true
            });
          
          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('visual-assets')
              .getPublicUrl(tempFileName);
            
            const similarityResult = await scoreFaceSimilarity(
              lovableApiKey,
              previewAnchorUrl,
              publicUrlData.publicUrl
            );
            
            if (similarityResult.score >= CONFIG.SIMILARITY_THRESHOLD) {
              previewVariations.push({
                url: publicUrlData.publicUrl,
                similarity_score: similarityResult.score
              });
              console.log(`[BuildIdentityPack] Preview variation ${i + 1} accepted: ${(similarityResult.score * 100).toFixed(1)}%`);
            } else {
              console.log(`[BuildIdentityPack] Preview variation ${i + 1} rejected: ${(similarityResult.score * 100).toFixed(1)}%`);
            }
          }
        }
        
        if (previewVariations.length >= 3) {
          console.log(`[BuildIdentityPack] Got enough preview variations, stopping early`);
          break;
        }
      }
      
      console.log(`[BuildIdentityPack] Preview complete: ${previewVariations.length} variations`);
      
      return new Response(JSON.stringify({
        success: true,
        previewMode: true,
        variations: previewVariations,
        pipeline_mode: IDENTITY_PIPELINE_MODE
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // =====================================================
    // NORMAL MODE - Full identity pack with DB persistence
    // =====================================================
    if (!influencerId) {
      throw new Error("influencerId is required");
    }

    const { data: settings } = await supabase
      .from("settings")
      .select("identity_audit_enabled, identity_guardrails_enabled")
      .limit(1)
      .single();
    
    const auditEnabled = settings?.identity_audit_enabled ?? false;
    // In legacy_original mode, only basic guardrails (face_detected, single_face)
    const guardrailsEnabled = settings?.identity_guardrails_enabled ?? true;
    
    console.log(`[BuildIdentityPack] Mode: ${IDENTITY_PIPELINE_MODE}, Audit: ${auditEnabled}, Guardrails: ${guardrailsEnabled}`);
    console.log(`[identity] params: threshold=${CONFIG.SIMILARITY_THRESHOLD}, variations=${CONFIG.TOTAL_VARIATIONS}`);

    const { data: influencer, error: queryError } = await supabase
      .from("influencers")
      .select("*")
      .eq("id", influencerId)
      .single();

    if (queryError || !influencer) {
      throw new Error("Influencer not found");
    }

    const { data: persona } = await supabase
      .from("personas")
      .select("visual_guidelines")
      .eq("influencer_id", influencerId)
      .single();
    
    const visualGuidelines = persona?.visual_guidelines || null;

    const hasExistingIdentity = (influencer.identity_pack_status === 'Ready' || influencer.identity_pack_status === 'Usable') && influencer.anchor_face_url;
    const isCurrentlyGenerating = influencer.identity_pack_status === 'Generating';
    const isPartiallyComplete = influencer.identity_pack_status === 'Failed' && influencer.anchor_face_url;
    
    // Check existing variations for potential resume
    const existingImages = (influencer.identity_images as any[]) || [];
    const existingVariationsCount = existingImages.length > 0 ? existingImages.length - 1 : 0;
    
    console.log(`[BuildIdentityPack] Mode: regenerate=${regenerate}, useUploadedAnchor=${useUploadedAnchor}`);
    console.log(`[BuildIdentityPack] Current state: status=${influencer.identity_pack_status}, variations=${existingVariationsCount}`);
    
    // =====================================================
    // JOB LOCKING - Prevent concurrent generation
    // =====================================================
    if (isCurrentlyGenerating && !useUploadedAnchor && !regenerate) {
      // Check if job is stuck (older than JOB_LOCK_TIMEOUT_MINUTES)
      // Use created_at since updated_at doesn't exist on influencers table
      const influencerCreatedAt = influencer.created_at ? new Date(influencer.created_at) : null;
      const now = new Date();
      const lockTimeoutMs = (CONFIG.JOB_LOCK_TIMEOUT_MINUTES || 15) * 60 * 1000;
      
      // For Generating status, check if we have partial progress (3+ variations)
      // If so, mark as Usable and allow Content Factory to proceed
      if (existingVariationsCount >= (CONFIG.MIN_USABLE_VARIATIONS || 3)) {
        console.log(`[BuildIdentityPack] Found ${existingVariationsCount} variations in Generating state - marking as Usable`);
        
        await supabase
          .from("influencers")
          .update({ identity_pack_status: "Usable" })
          .eq("id", influencerId);
        
        return new Response(JSON.stringify({ 
          success: true, 
          message: `Recovered ${existingVariationsCount} variations, marked as Usable`,
          identity_images: existingImages,
          final_status: 'Usable',
          is_usable: true
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      // Simple lock check - if another job started recently, reject
      console.log(`[BuildIdentityPack] JOB_LOCKED: Another generation may be in progress`);
      
      await logIdentityPackError(supabase, influencerId, 
        createStructuredError('JOB_LOCKED', 'Another job is already in progress'),
        { lastSuccessfulVariationCount: existingVariationsCount, totalAttempts: 0, pipelineMode: IDENTITY_PIPELINE_MODE }
      );
      
      return new Response(JSON.stringify({ 
        success: false, 
        message: 'Identity pack generation already in progress',
        generating: true,
        error_code: 'JOB_LOCKED'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    // =====================================================
    // PARTIAL RECOVERY - If Failed with partial progress, try to continue
    // =====================================================
    if (isPartiallyComplete && !regenerate && !useUploadedAnchor) {
      // Check if we have enough variations to mark as Usable
      if (existingVariationsCount >= (CONFIG.MIN_USABLE_VARIATIONS || 3)) {
        console.log(`[BuildIdentityPack] Recovering failed job with ${existingVariationsCount} variations - marking as Usable`);
        
        await supabase
          .from("influencers")
          .update({ identity_pack_status: "Usable" })
          .eq("id", influencerId);
        
        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "IdentityPackGenerated",
          message: `Identity pack recovered: ${existingVariationsCount} variations (Usable)`,
          payload: {
            action: 'IdentityPackRecovered',
            variations_recovered: existingVariationsCount,
            final_status: 'Usable',
            pipeline_mode: IDENTITY_PIPELINE_MODE
          }
        });
        
        return new Response(JSON.stringify({ 
          success: true, 
          message: `Recovered ${existingVariationsCount} variations, marked as Usable`,
          identity_images: existingImages,
          final_status: 'Usable',
          is_usable: true
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }
    
    if (!regenerate && !useUploadedAnchor && hasExistingIdentity) {
      console.log(`[BuildIdentityPack] Identity pack already locked (status: ${influencer.identity_pack_status})`);
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'Identity pack already locked',
        existing: true,
        locked: true
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[BuildIdentityPack] === Starting Identity Pack for ${influencer.name} ===`);

    let influencerGender = influencer.gender;
    if (!influencerGender || influencerGender === 'Unknown') {
      influencerGender = detectGender(influencer.name);
      console.log(`[BuildIdentityPack] Auto-detected gender: ${influencerGender}`);
    }

    const negativePrompt = generateNegativePrompt();
    
    // LEGACY ORIGINAL: Persist identity_seed for consistency
    // OBJETIVO 3: Persistir identity_seed ATIVAMENTE quando NULL
    let identitySeed = influencer.identity_seed;
    const wasNullSeed = identitySeed === null || identitySeed === undefined;
    
    if (wasNullSeed) {
      identitySeed = Math.floor(Math.random() * 999999999);
      console.log(`[identity] identity_seed was NULL, generated new seed: ${identitySeed}`);
      
      // PERSIST IMMEDIATELY to DB to prevent race conditions
      const { error: seedError } = await supabase
        .from("influencers")
        .update({ identity_seed: identitySeed })
        .eq("id", influencerId);
      
      if (seedError) {
        console.error(`[identity] Failed to persist identity_seed: ${seedError.message}`);
      } else {
        console.log(`[identity] identity_seed PERSISTED to DB: ${identitySeed}`);
        
        // Log the seed persistence
        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "PersonaGenerated",
          message: `Identity seed persisted: ${identitySeed}`,
          payload: {
            action: 'IdentitySeedPersisted',
            identity_seed: identitySeed,
            source: 'build-identity-pack'
          }
        });
      }
    } else {
      console.log(`[identity] Using existing identity_seed: ${identitySeed}`);
    }

    // =====================================================
    // ANCHOR DECISION LOGIC - LEGACY ORIGINAL MODE
    // Priority: uploadedAnchorUrl > anchor_face_url/identity_reference_url > Generate AI
    // regenerate does NOT block AI generation when no anchor exists
    // =====================================================
    const requestedUploadedAnchorUrl: string | null = typeof uploadedAnchorUrl === 'string' && uploadedAnchorUrl.startsWith('http')
      ? uploadedAnchorUrl
      : null;
    
    const existingAnchorUrl = influencer.anchor_face_url || influencer.identity_reference_url;
    
    let anchorFaceUrl: string;
    let isNewUpload = false;
    let isNewAiGeneration = false;
    
    if (requestedUploadedAnchorUrl) {
      // MODE A: Use uploaded anchor
      anchorFaceUrl = requestedUploadedAnchorUrl;
      isNewUpload = true;
      console.log(`[BuildIdentityPack] 📸 Using NEWLY UPLOADED anchor`);
      
    } else if (existingAnchorUrl) {
      // MODE B: Use existing anchor
      anchorFaceUrl = existingAnchorUrl;
      console.log(`[BuildIdentityPack] 🔒 Using EXISTING PROTECTED anchor`);
      
    } else {
      // MODE A (AI): Generate anchor by AI when no anchor exists
      // LEGACY ORIGINAL: regenerate does NOT block this path
      console.log(`[BuildIdentityPack] 🆕 No anchor exists. Creating NEW AI anchor...`);
      isNewAiGeneration = true;
      
      await supabase
        .from("influencers")
        .update({ 
          identity_pack_status: "Generating",
          identity_images: [],
          anchor_images: null
        })
        .eq("id", influencerId);

      const anchorPrompt = generateAnchorPrompt(influencerGender, influencer.niche, influencer.name, visualGuidelines);
      const anchorImageData = await generateImage(lovableApiKey, anchorPrompt);
      
      if (!anchorImageData) {
        await supabase
          .from("influencers")
          .update({ identity_pack_status: "Failed" })
          .eq("id", influencerId);
        throw new Error("Falha ao gerar imagem âncora inicial. Você pode fazer upload de uma foto manualmente.");
      }

      const generatedAnchorUrl = await uploadImage(supabase, anchorImageData, influencerId, 'anchor-face');
      
      if (!generatedAnchorUrl) {
        await supabase
          .from("influencers")
          .update({ identity_pack_status: "Failed" })
          .eq("id", influencerId);
        throw new Error("Falha ao salvar imagem âncora. Tente novamente.");
      }

      anchorFaceUrl = generatedAnchorUrl;
      console.log(`[BuildIdentityPack] ✅ NEW AI ANCHOR created`);
      
      await supabase
        .from("influencers")
        .update({ 
          anchor_face_url: anchorFaceUrl,
          identity_reference_url: anchorFaceUrl,
          profile_photo_url: anchorFaceUrl,
          profile_photo_status: 'AI_Generated',
          identity_images: [{ url: anchorFaceUrl, similarity_score: 1.0 }],
          identity_seed: identitySeed
        })
        .eq("id", influencerId);
    }
    
    // =====================================================
    // FORMAT CONVERSION - Ensure anchor is in compatible format
    // Convert to data URL if needed (Gemini accepts data URLs)
    // =====================================================
    try {
      anchorFaceUrl = await ensureCompatibleFormat(anchorFaceUrl);
    } catch (conversionError) {
      console.error('[BuildIdentityPack] ❌ Format conversion failed:', conversionError);
      
      await supabase
        .from("influencers")
        .update({ identity_pack_status: "Failed" })
        .eq("id", influencerId);
      
      const conversionErrorMessage = conversionError instanceof Error ? conversionError.message : String(conversionError);
      
      await logIdentityPackError(supabase, influencerId, 
        createStructuredError('ANCHOR_GENERATION_FAIL', `Format não suportado: ${conversionErrorMessage}`),
        { lastSuccessfulVariationCount: 0, totalAttempts: 0, pipelineMode: IDENTITY_PIPELINE_MODE }
      );
      
      return new Response(JSON.stringify({ 
        error: `Formato de imagem não suportado. Por favor, use PNG, JPEG ou WebP. Erro: ${conversionErrorMessage}` 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    const frozenAnchorUrl = anchorFaceUrl;
    console.log(`[BuildIdentityPack] FROZEN anchor URL (will not change)`);
    
    if (!isNewAiGeneration) {
      const updatePayload: Record<string, unknown> = { 
        identity_pack_status: "Generating",
        anchor_images: null,
        identity_seed: identitySeed
      };
      
      if (isNewUpload) {
        updatePayload.anchor_face_url = frozenAnchorUrl;
        updatePayload.identity_reference_url = frozenAnchorUrl;
        updatePayload.profile_photo_url = frozenAnchorUrl;
        updatePayload.identity_images = [{ url: frozenAnchorUrl, similarity_score: 1.0 }];
      } else {
        updatePayload.identity_images = [{ url: frozenAnchorUrl, similarity_score: 1.0 }];
      }
      
      await supabase
        .from("influencers")
        .update(updatePayload)
        .eq("id", influencerId);
    }

    // =====================================================
    // GENERATE VARIATIONS - LEGACY ORIGINAL MODE
    // Exactly 5 variations, sequential, per-variation retries only
    // NO second pass global retry
    // =====================================================
    const identityImages: Array<{ url: string; similarity_score?: number }> = [{ url: frozenAnchorUrl, similarity_score: 1.0 }];
    const generationLogs: any[] = [];
    
    const identityDescriptor = `SAME PERSON as anchor face. ${influencerGender === 'Female' ? 'Woman' : influencerGender === 'Male' ? 'Man' : 'Person'}, ${influencer.niche} content creator. MUST match reference exactly.`;

    console.log(`[BuildIdentityPack] 🚀 Starting SEQUENTIAL generation (${CONFIG.TOTAL_VARIATIONS} variations - LEGACY ORIGINAL MODE)`);
    
    let successCount = 0;
    
    // Single pass: try to generate all 5 variations (no second pass)
    for (let variationIndex = 0; variationIndex < CONFIG.TOTAL_VARIATIONS; variationIndex++) {
      console.log(`[identity] Starting variation ${variationIndex + 1}/${CONFIG.TOTAL_VARIATIONS}`);
      
      let variationAccepted = false;
      let bestScore = 0;
      
      for (let attempt = 1; attempt <= CONFIG.MAX_ATTEMPTS_PER_VARIATION; attempt++) {
        console.log(`[identity] variation=${variationIndex + 1} attempt=${attempt}`);
        
        const variationPrompt = generateVariationPrompt(variationIndex, influencerGender, influencer.niche, attempt);
        const variationImageData = await generateImage(lovableApiKey, variationPrompt, frozenAnchorUrl);
        
        if (!variationImageData) {
          console.log(`[identity] variation=${variationIndex + 1} attempt=${attempt} failed=generation_error`);
          continue;
        }
        
        const tempVariationUrl = await uploadImage(supabase, variationImageData, influencerId, `var-${variationIndex + 1}-${attempt}`);
        if (!tempVariationUrl) {
          console.log(`[identity] variation=${variationIndex + 1} attempt=${attempt} failed=upload_error`);
          continue;
        }
        
        const result = await scoreFaceSimilarity(lovableApiKey, frozenAnchorUrl, tempVariationUrl);
        console.log(`[identity] variation=${variationIndex + 1} attempt=${attempt} score=${result.score.toFixed(2)}`);
        
        // LEGACY ORIGINAL: Only basic guardrails (face_detected, single_face)
        if (guardrailsEnabled) {
          if (!result.face_detected_anchor || !result.face_detected_candidate || result.number_of_faces_candidate > 1) {
            await logSimilarityAudit(supabase, auditEnabled, {
              influencerId, anchorFaceUrl: frozenAnchorUrl, candidateImageUrl: tempVariationUrl, result,
              thresholdUsed: CONFIG.SIMILARITY_THRESHOLD, decision: 'rejected',
              rejectionReason: !result.face_detected_candidate ? 'no_face' : 'multi_face',
              sourceFunction: 'build-identity-pack'
            });
            continue;
          }
        }
        
        // Track best attempt
        if (result.score > bestScore && result.same_person) {
          bestScore = result.score;
        }
        
        // Get influencer-specific threshold with QUALITY FLOOR enforcement
        // FLOOR ENFORCEMENT: efetivo_threshold = max(db_threshold, 0.92)
        const dbThreshold = influencer.similarity_threshold || CONFIG.SIMILARITY_THRESHOLD;
        const threshold = Math.max(dbThreshold, CONFIG.MINIMUM_QUALITY_FLOOR || 0.92);
        
        if (dbThreshold < threshold) {
          console.log(`[identity] FLOOR: DB threshold ${dbThreshold.toFixed(2)} overridden to ${threshold.toFixed(2)}`);
        }
        
        // Accept if meets threshold
        if (result.score >= threshold && result.same_person) {
          // =====================================================
          // SECOND OPINION CHECK - For borderline scores (0.92-0.94)
          // =====================================================
          const BORDERLINE_UPPER = 0.94;
          if (result.score < BORDERLINE_UPPER) {
            console.log(`[identity] Borderline score ${result.score.toFixed(2)} - running second opinion...`);
            
            const secondOpinion = await getSecondOpinion(lovableApiKey, frozenAnchorUrl, tempVariationUrl);
            
            if (!secondOpinion.same_person) {
              console.log(`[identity] SECOND OPINION REJECTED: ${secondOpinion.reason} (confidence: ${secondOpinion.confidence.toFixed(2)})`);
              
              await logSimilarityAudit(supabase, auditEnabled, {
                influencerId, anchorFaceUrl: frozenAnchorUrl, candidateImageUrl: tempVariationUrl, result,
                thresholdUsed: threshold, decision: 'rejected',
                rejectionReason: 'wrong_identity',
                sourceFunction: 'build-identity-pack'
              });
              
              await logIdentityPackError(supabase, influencerId,
                createStructuredError('SECOND_OPINION_REJECTED', secondOpinion.reason, { 
                  variation_index: variationIndex + 1, 
                  attempt,
                  score: result.score 
                }),
                { lastSuccessfulVariationCount: successCount, totalAttempts: attempt, pipelineMode: IDENTITY_PIPELINE_MODE }
              );
              
              continue; // Try next attempt
            }
            console.log(`[identity] Second opinion CONFIRMED same person`);
          }
          
          await logSimilarityAudit(supabase, auditEnabled, {
            influencerId, anchorFaceUrl: frozenAnchorUrl, candidateImageUrl: tempVariationUrl, result,
            thresholdUsed: threshold, decision: 'accepted',
            sourceFunction: 'build-identity-pack'
          });
          
          identityImages.push({ url: tempVariationUrl, similarity_score: result.score });
          generationLogs.push({
            variation: variationIndex + 1,
            attempt,
            status: 'accepted',
            score: result.score
          });
          
          successCount++;
          variationAccepted = true;
          console.log(`[identity] variation=${variationIndex + 1} ACCEPTED score=${result.score.toFixed(2)}`);
          
          // INCREMENTAL SAVE: Persist immediately to survive timeouts
          await supabase
            .from("influencers")
            .update({ identity_images: identityImages })
            .eq("id", influencerId);
          console.log(`[identity] ✅ Progress saved: ${identityImages.length} images (1 anchor + ${successCount} variations)`);
          
          break;
        }
        
        await logSimilarityAudit(supabase, auditEnabled, {
          influencerId, anchorFaceUrl: frozenAnchorUrl, candidateImageUrl: tempVariationUrl, result,
          thresholdUsed: threshold, decision: 'rejected',
          rejectionReason: !result.same_person ? 'wrong_identity' : 'low_similarity',
          sourceFunction: 'build-identity-pack'
        });
        
        // Log structured error for tracking
        await logIdentityPackError(supabase, influencerId,
          createStructuredError(
            !result.same_person ? 'SIMILARITY_WRONG_PERSON' : 'SIMILARITY_BELOW_THRESHOLD',
            `Score ${result.score.toFixed(2)} below threshold ${threshold.toFixed(2)}`,
            { variation_index: variationIndex + 1, attempt, score: result.score }
          ),
          { lastSuccessfulVariationCount: successCount, totalAttempts: attempt, pipelineMode: IDENTITY_PIPELINE_MODE }
        );
      }
      
      if (!variationAccepted) {
        console.log(`[identity] variation=${variationIndex + 1} FAILED after ${CONFIG.MAX_ATTEMPTS_PER_VARIATION} attempts (best=${bestScore.toFixed(2)})`);
        generationLogs.push({
          variation: variationIndex + 1,
          status: 'failed',
          best_score: bestScore,
          reason: 'below_threshold'
        });
      }
      
      // Update progress after each variation (also updates updated_at for job lock)
      await supabase
        .from("influencers")
        .update({ 
          identity_images: identityImages,
          updated_at: new Date().toISOString()
        })
        .eq("id", influencerId);
      
      console.log(`[identity] progress=${identityImages.length}/${CONFIG.TOTAL_VARIATIONS + 1} (${successCount} variations accepted)`);
    }

    // =====================================================
    // FINALIZATION - WITH "USABLE" STATUS SUPPORT
    // - "Ready": All 5 variations completed
    // - "Usable": 3+ variations completed (Content Factory can operate)
    // - "Failed": Less than 3 variations
    // =====================================================
    const totalImages = identityImages.length;
    const variationsGenerated = totalImages - 1; // subtract anchor
    
    console.log(`[identity] final_count=${totalImages} (anchor + ${variationsGenerated} variations)`);

    // Determine final status based on variations count
    let finalStatus: 'Ready' | 'Usable' | 'Failed';
    const minUsable = CONFIG.MIN_USABLE_VARIATIONS || 3;
    const minRequired = CONFIG.MIN_REQUIRED_VARIATIONS || 5;
    
    if (variationsGenerated >= minRequired) {
      finalStatus = 'Ready';
    } else if (variationsGenerated >= minUsable) {
      finalStatus = 'Usable';
      console.log(`[BuildIdentityPack] ⚠️ USABLE - ${variationsGenerated}/${minRequired} variations (Content Factory can operate)`);
    } else {
      finalStatus = 'Failed';
      console.log(`[BuildIdentityPack] ❌ FAILED - only ${variationsGenerated}/${minUsable} variations (minimum for Usable)`);
      
      await supabase
        .from("influencers")
        .update({ 
          identity_pack_status: "Failed",
          identity_images: identityImages
        })
        .eq("id", influencerId);

      await logIdentityPackError(supabase, influencerId,
        createStructuredError('SIMILARITY_BELOW_THRESHOLD', 
          `Only ${variationsGenerated} of ${minUsable} minimum variations generated`,
          { score: variationsGenerated / minRequired }
        ),
        { lastSuccessfulVariationCount: variationsGenerated, totalAttempts: CONFIG.TOTAL_VARIATIONS * CONFIG.MAX_ATTEMPTS_PER_VARIATION, pipelineMode: IDENTITY_PIPELINE_MODE }
      );

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Error",
        message: `Identity pack failed: only ${variationsGenerated}/${minUsable} variations met threshold. Sua foto âncora foi mantida.`,
        payload: { 
          action: 'IdentityPackFailed',
          error_code: 'INSUFFICIENT_VARIATIONS',
          variations_generated: variationsGenerated,
          variations_required: minRequired,
          variations_usable_minimum: minUsable,
          pipeline_mode: IDENTITY_PIPELINE_MODE,
          logs: generationLogs,
          anchor_preserved: true
        },
      });

      throw new Error(`Gerou apenas ${variationsGenerated} de ${minUsable} variações mínimas. Tente novamente.`);
    }

    // SUCCESS (Ready or Usable) - Save final state
    const finalUpdatePayload: Record<string, unknown> = {
      gender: influencerGender,
      identity_descriptor: identityDescriptor,
      identity_seed: identitySeed,
      identity_negative_prompt: negativePrompt,
      identity_pack_status: finalStatus,
      identity_images: identityImages,
      anchor_images: null
    };
    
    const anchorWasNewlyCreated = isNewUpload || isNewAiGeneration;
    if (anchorWasNewlyCreated) {
      finalUpdatePayload.anchor_face_url = frozenAnchorUrl;
      finalUpdatePayload.identity_reference_url = frozenAnchorUrl;
      finalUpdatePayload.profile_photo_url = frozenAnchorUrl;
    }
    
    await supabase
      .from("influencers")
      .update(finalUpdatePayload)
      .eq("id", influencerId);

    const anchorSource = isNewUpload ? 'uploaded' : isNewAiGeneration ? 'ai_generated' : 'existing_protected';
    const statusMessage = finalStatus === 'Ready' 
      ? `Identity pack ${regenerate ? 'regenerated' : 'created'} with ${variationsGenerated} variations`
      : `Identity pack parcialmente pronto (${variationsGenerated}/${minRequired} variações). Content Factory pode operar.`;
      
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "IdentityPackGenerated",
      message: `Identity pack ${regenerate ? 'regenerated' : 'created'} for ${influencer.name} (${totalImages} images, ${variationsGenerated} variations, status: ${finalStatus})`,
      payload: { 
        gender: influencerGender,
        identity_seed: identitySeed,
        anchor_source: anchorSource,
        total_images: totalImages,
        variations_generated: variationsGenerated,
        final_status: finalStatus,
        pipeline_mode: IDENTITY_PIPELINE_MODE,
        similarity_threshold: CONFIG.SIMILARITY_THRESHOLD,
        logs: generationLogs
      },
    });

    console.log(`[BuildIdentityPack] === COMPLETE for ${influencer.name} (status: ${finalStatus}) ===`);
    console.log(`[identity] final: ${totalImages} images, ${variationsGenerated} variations, pipeline=${IDENTITY_PIPELINE_MODE}`);

    return new Response(
      JSON.stringify({
        success: true,
        gender: influencerGender,
        anchor_face_url: frozenAnchorUrl,
        anchor_source: anchorSource,
        identity_images: identityImages,
        total_images: totalImages,
        variations_generated: variationsGenerated,
        final_status: finalStatus,
        is_usable: finalStatus === 'Ready' || finalStatus === 'Usable',
        pipeline_mode: IDENTITY_PIPELINE_MODE,
        similarity_threshold: CONFIG.SIMILARITY_THRESHOLD,
        locked: true,
        logs: generationLogs,
        message: statusMessage,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[BuildIdentityPack] Error:", error);
    
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const body = await req.clone().json().catch(() => ({}));
      if (body.influencerId) {
        // CRITICAL: Preserve any partial progress before marking as failed
        const { data: currentState } = await supabase
          .from("influencers")
          .select("identity_images, anchor_face_url")
          .eq("id", body.influencerId)
          .single();
        
        const existingImages = (currentState?.identity_images as any[]) || [];
        const variationsCount = existingImages.length > 0 ? existingImages.length - 1 : 0;
        const minUsable = CONFIG.MIN_USABLE_VARIATIONS || 3;
        
        console.log(`[BuildIdentityPack] Error recovery: ${variationsCount} variations saved`);
        
        // If we have enough variations, mark as Usable instead of Failed
        let finalStatus = 'Failed';
        if (variationsCount >= minUsable && currentState?.anchor_face_url) {
          finalStatus = 'Usable';
          console.log(`[BuildIdentityPack] ⚠️ Marking as USABLE despite error (${variationsCount} variations)`);
        }
        
        await supabase
          .from("influencers")
          .update({ identity_pack_status: finalStatus })
          .eq("id", body.influencerId);
        
        // Log the error with preserved state info
        await supabase.from("activity_logs").insert({
          influencer_id: body.influencerId,
          event_type: "Error",
          message: `Identity pack error: ${error instanceof Error ? error.message : 'Unknown error'}. Preserved ${variationsCount} variations.`,
          payload: {
            action: 'IdentityPackError',
            error_code: 'EXECUTION_ERROR',
            error_message: error instanceof Error ? error.message : 'Unknown',
            variations_preserved: variationsCount,
            final_status: finalStatus,
            pipeline_mode: IDENTITY_PIPELINE_MODE
          }
        });
      }
    } catch (recoveryError) {
      console.error("[BuildIdentityPack] Recovery also failed:", recoveryError);
    }

    // Check if we preserved partial progress
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      const body = await req.clone().json().catch(() => ({}));
      
      if (body.influencerId) {
        const { data: finalState } = await supabase
          .from("influencers")
          .select("identity_pack_status, identity_images")
          .eq("id", body.influencerId)
          .single();
        
        const existingImages = (finalState?.identity_images as any[]) || [];
        const variationsCount = existingImages.length > 0 ? existingImages.length - 1 : 0;
        
        // If marked as Usable, return success response instead of error
        if (finalState?.identity_pack_status === 'Usable') {
          return new Response(
            JSON.stringify({
              success: true,
              identity_images: existingImages,
              final_status: 'Usable',
              is_usable: true,
              variations_generated: variationsCount,
              message: `Timeout occurred but preserved ${variationsCount} variations. Content Factory can proceed.`,
              partial_completion: true
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    } catch (finalCheckError) {
      console.error("[BuildIdentityPack] Final check failed:", finalCheckError);
    }
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
