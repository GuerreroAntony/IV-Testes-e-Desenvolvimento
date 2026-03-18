/**
 * RUNWAY API UTILITIES
 * ====================
 * 
 * CRITICAL RULE: Runway API has a HARD LIMIT of 1000 characters for promptText.
 * All prompts MUST be sanitized through sanitizeRunwayPrompt() before sending to the API.
 * 
 * CRITICAL: For videos WITH VOICE/SPEECH, use HeyGen Lip Sync API (preferred).
 * Runway Lip Sync endpoint is currently unavailable/returning errors.
 * 
 * PROMPT BASE GLOBAL (para todos os vídeos de Reels):
 * - Preservar INTEGRALMENTE a identidade do influencer
 * - NÃO alterar traços, proporções, rosto, olhos, nariz, boca, tom de pele
 * - Animar rosto, cabeça, pescoço, ombros e torso com micro movimentos humanos
 * - Respiração visível sutil, piscadas irregulares e naturais
 * - Aparência de vídeo real gravado por câmera profissional
 * - EVITAR: visual de avatar, boneco digital, CGI, cartoon, filtro de IA
 * 
 * @see video-prompts.ts para o prompt base global completo
 */

import { COMPACT_REELS_VIDEO_PROMPT, HEYGEN_QUALITY_GUIDELINES } from "./video-prompts.ts";

/**
 * MANDATORY: Sanitize and truncate prompts for Runway API
 * 
 * Runway Gen-3 Alpha API has a strict 1000 character limit for promptText.
 * This function ensures all prompts comply with this limit.
 * 
 * @param prompt - The original prompt text
 * @param maxLength - Maximum length (default: 990 to leave some buffer)
 * @returns Sanitized prompt that is guaranteed to be under the limit
 */
export function sanitizeRunwayPrompt(prompt: string, maxLength: number = 990): string {
  // Remove extra whitespace and newlines
  let sanitized = prompt
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  // Truncate if necessary
  if (sanitized.length > maxLength) {
    console.log(`[Runway] Warning: Prompt truncated from ${sanitized.length} to ${maxLength} chars`);
    sanitized = sanitized.substring(0, maxLength);
  }
  
  console.log(`[Runway] Prompt length: ${sanitized.length} chars`);
  return sanitized;
}

/**
 * Runway API Configuration
 */
export const RUNWAY_CONFIG = {
  // CRITICAL: Maximum prompt length accepted by Runway API
  MAX_PROMPT_LENGTH: 1000,
  
  // Safe buffer to avoid edge cases
  SAFE_PROMPT_LENGTH: 990,
  
  // Default video settings
  DEFAULT_DURATION: 5,
  DEFAULT_RATIO: "768:1280", // 9:16 vertical
  DEFAULT_MODEL: "gen3a_turbo",
  
  // API endpoints
  API_BASE: "https://api.dev.runwayml.com/v1",
  API_VERSION: "2024-11-06",
  
  // Lip Sync endpoint (Character Performance) - CURRENTLY UNAVAILABLE
  LIP_SYNC_ENDPOINT: "https://api.dev.runwayml.com/v1/lipsync",
  
  // Quality guidelines (same as HeyGen for consistency)
  QUALITY_GUIDELINES: HEYGEN_QUALITY_GUIDELINES,
};

/**
 * Build a compact, effective video prompt that stays under 1000 chars
 * Uses moderation-safe terminology to avoid Runway content filters.
 * 
 * NOTE: This is for image_to_video (narration mode only).
 * For talking_head with voice, use Lip Sync API directly.
 * 
 * @param params - Parameters for building the prompt
 * @returns A sanitized prompt ready for Runway API
 */
export function buildCompactVideoPrompt(params: {
  influencerName: string;
  gender: string;
  niche: string;
  caption: string;
  videoMode: 'talking_head' | 'narration' | 'mixed';
}): string {
  const { influencerName, gender, niche, caption, videoMode } = params;
  
  // Use moderation-safe terminology - avoid "adult", "anatomy", "body" terms
  const isMale = gender?.toLowerCase() === "male";
  const genderDesc = isMale ? "male influencer" : "female influencer";
  
  // Clean caption - max 60 chars, remove hashtags/mentions/URLs
  const cleanedCaption = caption
    .replace(/#\w+/g, "")
    .replace(/@\w+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .trim()
    .substring(0, 60);

  // Niche-specific styling (short keywords)
  const nicheStyle: Record<string, string> = {
    Fashion: "editorial lighting, fashion aesthetic",
    Beauty: "beauty lighting, soft glow",
    Fitness: "dynamic energy, golden hour",
    Travel: "cinematic, wanderlust aesthetic",
    Food: "warm inviting tones",
    Tech: "modern minimalist, cool tones",
    Lifestyle: "warm natural tones",
    Humor: "expressive, relatable",
    Gaming: "ambient RGB, energetic",
    Pets: "heartwarming, natural",
    Finance: "professional, confident",
    Business: "corporate elegance",
    Religion: "peaceful, serene lighting",
  };
  const styleHint = nicheStyle[niche] || "cinematic natural lighting";

  // USAR PROMPT BASE GLOBAL como base
  // Para narration mode - movimentos sutis, sem lip sync
  // Para talking_head - NÃO usar Runway, usar HeyGen
  const modeInstruction = videoMode === 'talking_head'
    ? "looking directly at camera, natural presence, direct eye contact, subtle movements"
    : "cinematic lifestyle scene, subtle natural movements, voiceover narration";

  // Build prompt incorporating GLOBAL REELS GUIDELINES
  // - Preserve identity exactly
  // - Full human animation (face, head, neck, shoulders, torso)
  // - Natural micro-movements, breathing, blinking
  // - No AI/avatar appearance
  const prompt = `${COMPACT_REELS_VIDEO_PROMPT}

Context: ${genderDesc} named ${influencerName}, ${niche} content creator. ${modeInstruction}. ${styleHint}. Theme: ${cleanedCaption}.`;

  // Always sanitize before returning (limit to 990 chars)
  return sanitizeRunwayPrompt(prompt);
}

/**
 * RUNWAY LIP SYNC API
 * ===================
 * 
 * MANDATORY: Use this for ALL videos with voice/speech.
 * This endpoint creates videos with real lip synchronization.
 * 
 * Pipeline:
 * 1. Generate image (from content, NOT profile photo)
 * 2. Generate audio with ElevenLabs
 * 3. Call Lip Sync API with image + audio
 * 4. Receive video with synchronized lips
 * 
 * @param params - Lip sync parameters
 * @returns Result with video URL or error
 */
export async function generateVideoWithLipSync(params: {
  inputImage: string;  // URL of the content image (NOT profile photo)
  inputAudio: string;  // URL of the ElevenLabs audio file
  duration?: number;   // Optional: 5 or 10 seconds
  apiKey: string;      // RUNWAY_API_KEY
}): Promise<{ 
  success: boolean; 
  videoUrl: string | null; 
  taskId: string | null; 
  error: string | null 
}> {
  const { inputImage, inputAudio, duration = 5, apiKey } = params;

  if (!apiKey) {
    return { success: false, videoUrl: null, taskId: null, error: "RUNWAY_API_KEY not configured" };
  }

  try {
    console.log("[Runway LipSync] Starting lip sync generation...");
    console.log("[Runway LipSync] Image:", inputImage.substring(0, 80));
    console.log("[Runway LipSync] Audio:", inputAudio.substring(0, 80));

    // Create lip sync task
    const createResponse = await fetch(RUNWAY_CONFIG.LIP_SYNC_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Runway-Version": RUNWAY_CONFIG.API_VERSION,
      },
      body: JSON.stringify({
        model: "gen3a_turbo",
        input_image: inputImage,
        input_audio: inputAudio,
        duration: duration,
        // Vertical 9:16 format for Reels/Stories
        options: {
          aspect_ratio: "9:16",
          watermark: false,
        }
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("[Runway LipSync] Create task error:", createResponse.status, errorText);
      
      let parsedMessage: string | undefined;
      try {
        const parsed = JSON.parse(errorText);
        parsedMessage = parsed?.error || parsed?.message;
      } catch {
        // ignore
      }
      
      const msg = parsedMessage || errorText || `Runway Lip Sync API error: ${createResponse.status}`;
      return { success: false, videoUrl: null, taskId: null, error: msg };
    }

    const createData = await createResponse.json();
    const taskId = createData.id;
    console.log("[Runway LipSync] Task created:", taskId);

    // Poll for completion (max 5 minutes for lip sync)
    const maxAttempts = 60;
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`${RUNWAY_CONFIG.API_BASE}/tasks/${taskId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "X-Runway-Version": RUNWAY_CONFIG.API_VERSION,
        }
      });

      if (!statusResponse.ok) {
        console.error("[Runway LipSync] Status check failed:", statusResponse.status);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log(`[Runway LipSync] Status: ${statusData.status} (attempt ${attempt + 1})`);

      if (statusData.status === "SUCCEEDED") {
        const videoUrl = statusData.output?.[0] || statusData.artifacts?.[0]?.url;
        if (videoUrl) {
          console.log("[Runway LipSync] Video with lip sync ready:", videoUrl.substring(0, 80));
          return { success: true, videoUrl, taskId, error: null };
        }
        return { success: false, videoUrl: null, taskId, error: "No video URL in response" };
      }

      if (statusData.status === "FAILED") {
        const errorMsg = statusData.failure || statusData.failureCode || "Lip sync generation failed";
        console.error("[Runway LipSync] Generation failed:", errorMsg);
        return { success: false, videoUrl: null, taskId, error: errorMsg };
      }
    }

    return { success: false, videoUrl: null, taskId, error: "Timeout waiting for lip sync video" };

  } catch (error) {
    console.error("[Runway LipSync] Exception:", error);
    return { 
      success: false, 
      videoUrl: null, 
      taskId: null, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

/**
 * Generate video with Runway image_to_video (ONLY for narration mode)
 * 
 * WARNING: Do NOT use this for videos with voice/speech.
 * For videos with voice, use generateVideoWithLipSync() instead.
 * 
 * @deprecated for talking videos - use generateVideoWithLipSync
 */
export async function generateVideoWithImageToVideo(params: {
  promptImage: string;
  promptText: string;
  duration?: number;
  apiKey: string;
}): Promise<{ 
  success: boolean; 
  videoUrl: string | null; 
  taskId: string | null; 
  error: string | null 
}> {
  const { promptImage, promptText, duration = 5, apiKey } = params;

  if (!apiKey) {
    return { success: false, videoUrl: null, taskId: null, error: "RUNWAY_API_KEY not configured" };
  }

  try {
    console.log("[Runway ImageToVideo] Starting (NARRATION mode only)...");
    console.log("[Runway ImageToVideo] Image:", promptImage.substring(0, 80));
    
    const sanitizedPrompt = sanitizeRunwayPrompt(promptText);

    const createResponse = await fetch(`${RUNWAY_CONFIG.API_BASE}/image_to_video`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-Runway-Version": RUNWAY_CONFIG.API_VERSION,
      },
      body: JSON.stringify({
        model: RUNWAY_CONFIG.DEFAULT_MODEL,
        promptImage: promptImage,
        promptText: sanitizedPrompt,
        duration: duration,
        ratio: RUNWAY_CONFIG.DEFAULT_RATIO,
        watermark: false,
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("[Runway ImageToVideo] Create task error:", createResponse.status, errorText);
      
      let parsedMessage: string | undefined;
      try {
        const parsed = JSON.parse(errorText);
        parsedMessage = parsed?.error || parsed?.message;
      } catch {
        // ignore
      }
      
      const msg = parsedMessage || errorText || `Runway API error: ${createResponse.status}`;
      return { success: false, videoUrl: null, taskId: null, error: msg };
    }

    const createData = await createResponse.json();
    const taskId = createData.id;
    console.log("[Runway ImageToVideo] Task created:", taskId);

    // Poll for completion
    const maxAttempts = 30;
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`${RUNWAY_CONFIG.API_BASE}/tasks/${taskId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "X-Runway-Version": RUNWAY_CONFIG.API_VERSION,
        }
      });

      if (!statusResponse.ok) {
        console.error("[Runway ImageToVideo] Status check failed:", statusResponse.status);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log(`[Runway ImageToVideo] Status: ${statusData.status} (attempt ${attempt + 1})`);

      if (statusData.status === "SUCCEEDED") {
        const videoUrl = statusData.output?.[0] || statusData.artifacts?.[0]?.url;
        if (videoUrl) {
          console.log("[Runway ImageToVideo] Video ready:", videoUrl.substring(0, 80));
          return { success: true, videoUrl, taskId, error: null };
        }
        return { success: false, videoUrl: null, taskId, error: "No video URL in response" };
      }

      if (statusData.status === "FAILED") {
        const errorMsg = statusData.failure || statusData.failureCode || "Generation failed";
        console.error("[Runway ImageToVideo] Generation failed:", errorMsg);
        return { success: false, videoUrl: null, taskId, error: errorMsg };
      }
    }

    return { success: false, videoUrl: null, taskId, error: "Timeout waiting for video" };

  } catch (error) {
    console.error("[Runway ImageToVideo] Exception:", error);
    return { 
      success: false, 
      videoUrl: null, 
      taskId: null, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}
