/**
 * HEYGEN API UTILITIES
 * ====================
 * 
 * HeyGen is the PRIMARY provider for lip-sync talking videos.
 * It offers high-quality lip synchronization with support for:
 * - Talking photos (static images animated with lip sync)
 * - External audio URLs (ElevenLabs integration)
 * - 9:16 vertical format for Reels/Stories
 * 
 * REGRAS DE IDENTIDADE (PROMPT BASE GLOBAL):
 * - Preservar INTEGRALMENTE a identidade do influencer
 * - NÃO alterar traços, proporções, rosto, olhos, nariz, boca, tom de pele
 * - PROIBIDO "reinterpretação" do rosto - deve permanecer fiel ao original
 * - NUNCA usar profile_photo_url como fonte visual
 * - SEMPRE usar visual_asset_url do conteúdo ou anchor image
 * 
 * ANIMAÇÃO HUMANA COMPLETA:
 * - Animar rosto, cabeça, pescoço, ombros e torso com micro movimentos
 * - Respiração visível sutil, ajustes de postura, microinclinações
 * - Piscadas irregulares e naturais, movimentos oculares realistas
 * - Sincronização labial precisa e humana
 * 
 * ESTILO FINAL OBRIGATÓRIO:
 * - Aparência de vídeo real gravado por câmera profissional
 * - EVITAR: visual de avatar, boneco digital, CGI, cartoon, filtro de IA
 * - Resultado INDISTINGUÍVEL de vídeo humano real
 * 
 * @see video-prompts.ts para o prompt base global completo
 */

import { HEYGEN_QUALITY_GUIDELINES } from "./video-prompts.ts";

export const HEYGEN_CONFIG = {
  API_BASE: "https://api.heygen.com",
  // CORRETO: Endpoint de upload para talking photos (subdomínio diferente!)
  TALKING_PHOTO_UPLOAD_ENDPOINT: "https://upload.heygen.com/v1/talking_photo",
  // Endpoint para listar talking photos existentes
  TALKING_PHOTO_LIST_ENDPOINT: "https://api.heygen.com/v1/talking_photo.list",
  VIDEO_GENERATE_ENDPOINT: "https://api.heygen.com/v2/video/generate",
  VIDEO_STATUS_ENDPOINT: "https://api.heygen.com/v1/video_status.get",
  
  // Default dimensions for 9:16 vertical format - FULL HD
  // Conta atualizada para plano com suporte a alta resolução
  VERTICAL_WIDTH: HEYGEN_QUALITY_GUIDELINES.resolution.width,
  VERTICAL_HEIGHT: HEYGEN_QUALITY_GUIDELINES.resolution.height,
  
  // Produção - sem marca d'água
  USE_TEST_MODE: false,
  
  // Polling settings
  MAX_POLL_ATTEMPTS: 120, // 10 minutes max (5s * 120)
  POLL_INTERVAL_MS: 5000,
  
  // Quality guidelines reference
  QUALITY_GUIDELINES: HEYGEN_QUALITY_GUIDELINES,
};

/**
 * Download image and convert to binary for HeyGen upload
 */
async function downloadImageAsBlob(imageUrl: string): Promise<{ blob: Blob; contentType: string } | null> {
  try {
    console.log("[HeyGen] Downloading image for upload...");
    const response = await fetch(imageUrl);
    
    if (!response.ok) {
      console.error("[HeyGen] Failed to download image:", response.status);
      return null;
    }
    
    const contentType = response.headers.get("content-type") || "image/jpeg";
    const blob = await response.blob();
    
    console.log("[HeyGen] Image downloaded:", blob.size, "bytes,", contentType);
    return { blob, contentType };
  } catch (error) {
    console.error("[HeyGen] Error downloading image:", error);
    return null;
  }
}

/**
 * Upload an image to HeyGen as a Talking Photo
 * CORRIGIDO: Usa upload.heygen.com com binary upload
 * 
 * @param imageUrl - Public URL of the image to animate (MUST be content visual, NOT profile photo)
 * @param apiKey - HeyGen API key
 * @returns Talking photo ID for use in video generation
 */
export async function createTalkingPhoto(
  imageUrl: string,
  apiKey: string
): Promise<{ success: boolean; talkingPhotoId: string | null; error: string | null }> {
  if (!apiKey) {
    return { success: false, talkingPhotoId: null, error: "HEYGEN_API_KEY not configured" };
  }

  try {
    console.log("[HeyGen] Creating talking photo from content image...");
    console.log("[HeyGen] Source Image URL:", imageUrl.substring(0, 100));

    // REGRA: Verificar que não é profile_photo
    if (imageUrl.includes("profile-photos") || imageUrl.includes("profile_photo")) {
      console.error("[HeyGen] BLOCKED: Cannot use profile_photo_url for video generation!");
      return { 
        success: false, 
        talkingPhotoId: null, 
        error: "FORBIDDEN: Cannot use profile photo for video. Use content visual_asset_url instead." 
      };
    }

    // Step 1: Download the image
    const imageData = await downloadImageAsBlob(imageUrl);
    if (!imageData) {
      return { success: false, talkingPhotoId: null, error: "Failed to download source image" };
    }

    // Step 2: Upload to HeyGen as binary (CORRETO: usa upload.heygen.com)
    console.log("[HeyGen] Uploading to HeyGen talking_photo endpoint...");
    const response = await fetch(HEYGEN_CONFIG.TALKING_PHOTO_UPLOAD_ENDPOINT, {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        "Content-Type": imageData.contentType,
      },
      body: imageData.blob,
    });

    const responseText = await response.text();
    console.log("[HeyGen] Upload response status:", response.status);
    console.log("[HeyGen] Upload response body:", responseText.substring(0, 500));

    if (!response.ok) {
      console.error("[HeyGen] Create talking photo error:", response.status, responseText);
      
      let parsedMessage: string | undefined;
      try {
        const parsed = JSON.parse(responseText);
        parsedMessage = parsed?.error?.message || parsed?.message || parsed?.error;
      } catch {
        // If response is HTML (404 page), extract meaningful error
        if (responseText.includes("<!DOCTYPE") || responseText.includes("<html")) {
          parsedMessage = `HeyGen API returned HTML error page (status ${response.status}) - check API key and endpoint`;
        }
      }
      
      const msg = parsedMessage || responseText || `HeyGen API error: ${response.status}`;
      return { success: false, talkingPhotoId: null, error: msg };
    }

    const data = JSON.parse(responseText);
    console.log("[HeyGen] Parsed response data:", JSON.stringify(data).substring(0, 300));
    
    // Try different response formats - HeyGen API may use different field names
    const talkingPhotoId = 
      data.data?.talking_photo_id || 
      data.data?.photo_id || 
      data.data?.id ||
      data.data?.talking_photo?.talking_photo_id ||
      data.talking_photo_id || 
      data.photo_id || 
      data.id;

    if (!talkingPhotoId) {
      console.error("[HeyGen] No talking_photo_id in response:", data);
      return { 
        success: false, 
        talkingPhotoId: null, 
        error: `No talking_photo_id returned. Full response: ${JSON.stringify(data).substring(0, 400)}` 
      };
    }

    console.log("[HeyGen] Talking photo created successfully:", talkingPhotoId);
    return { success: true, talkingPhotoId, error: null };

  } catch (error) {
    console.error("[HeyGen] Exception creating talking photo:", error);
    return {
      success: false,
      talkingPhotoId: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Generate a video with HeyGen using a talking photo and audio
 * 
 * REGRAS OBRIGATÓRIAS:
 * - mode = talking_head
 * - aspect_ratio = 9:16
 * - identity_lock = true (não criar avatar novo)
 * - forbid_new_avatar = true
 * - style = photorealistic, natural, human
 * 
 * @param params - Video generation parameters
 * @returns Video ID for status polling
 */
export async function generateHeyGenVideo(params: {
  talkingPhotoId: string;
  audioUrl: string;
  aspectRatio?: "9:16" | "16:9" | "1:1";
  apiKey: string;
}): Promise<{ success: boolean; videoId: string | null; error: string | null }> {
  const { talkingPhotoId, audioUrl, aspectRatio = "9:16", apiKey } = params;

  if (!apiKey) {
    return { success: false, videoId: null, error: "HEYGEN_API_KEY not configured" };
  }

  try {
    console.log("[HeyGen] Starting video generation with lip sync...");
    console.log("[HeyGen] Talking photo ID:", talkingPhotoId);
    console.log("[HeyGen] Audio URL:", audioUrl.substring(0, 80));
    console.log("[HeyGen] Aspect ratio:", aspectRatio);

    const dimensions = {
      width: aspectRatio === "9:16" ? HEYGEN_CONFIG.VERTICAL_WIDTH : 
             aspectRatio === "1:1" ? 1080 : 1920,
      height: aspectRatio === "9:16" ? HEYGEN_CONFIG.VERTICAL_HEIGHT : 
              aspectRatio === "1:1" ? 1080 : 1080,
    };

    // Payload seguindo especificação HeyGen v2
    const payload = {
      video_inputs: [
        {
          character: {
            type: "talking_photo",
            talking_photo_id: talkingPhotoId,
          },
          voice: {
            type: "audio",
            audio_url: audioUrl,
          },
          // Configurações de qualidade
          background: {
            type: "color",
            value: "#000000", // Fundo preto para 9:16
          },
        },
      ],
      dimension: dimensions,
      // Usar test mode se configurado (gera com watermark, mas sem limites de resolução)
      test: HEYGEN_CONFIG.USE_TEST_MODE,
    };

    console.log("[HeyGen] Video generation payload:", JSON.stringify(payload).substring(0, 500));

    const response = await fetch(HEYGEN_CONFIG.VIDEO_GENERATE_ENDPOINT, {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    console.log("[HeyGen] Generate video response status:", response.status);
    console.log("[HeyGen] Generate video response:", responseText.substring(0, 500));

    if (!response.ok) {
      console.error("[HeyGen] Generate video error:", response.status, responseText);
      
      let parsedMessage: string | undefined;
      try {
        const parsed = JSON.parse(responseText);
        parsedMessage = parsed?.error?.message || parsed?.message || parsed?.error;
      } catch {
        // ignore
      }
      
      const msg = parsedMessage || responseText || `HeyGen API error: ${response.status}`;
      return { success: false, videoId: null, error: msg };
    }

    const data = JSON.parse(responseText);
    const videoId = data.data?.video_id;

    if (!videoId) {
      console.error("[HeyGen] No video_id in response:", data);
      return { success: false, videoId: null, error: `No video_id returned. Response: ${JSON.stringify(data).substring(0, 300)}` };
    }

    console.log("[HeyGen] Video generation started:", videoId);
    return { success: true, videoId, error: null };

  } catch (error) {
    console.error("[HeyGen] Exception generating video:", error);
    return {
      success: false,
      videoId: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Check HeyGen video generation status
 * 
 * @param videoId - Video ID to check
 * @param apiKey - HeyGen API key
 * @returns Status and video URL if completed
 */
export async function checkHeyGenVideoStatus(
  videoId: string,
  apiKey: string
): Promise<{
  status: "pending" | "processing" | "completed" | "failed";
  videoUrl: string | null;
  progress: number | null;
  error: string | null;
}> {
  try {
    const response = await fetch(
      `${HEYGEN_CONFIG.VIDEO_STATUS_ENDPOINT}?video_id=${videoId}`,
      {
        method: "GET",
        headers: {
          "X-Api-Key": apiKey,
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[HeyGen] Status check error:", response.status, errorText);
      return { status: "failed", videoUrl: null, progress: null, error: errorText };
    }

    const data = await response.json();
    const rawStatus = data.data?.status?.toLowerCase() || "pending";
    const videoUrl = data.data?.video_url || null;
    const progress = data.data?.progress || null;
    const error = data.data?.error || null;

    // Normalize status
    let status: "pending" | "processing" | "completed" | "failed";
    if (rawStatus === "completed" || rawStatus === "done") {
      status = "completed";
    } else if (rawStatus === "failed" || rawStatus === "error") {
      status = "failed";
    } else if (rawStatus === "processing" || rawStatus === "rendering") {
      status = "processing";
    } else {
      status = "pending";
    }

    return { status, videoUrl, progress, error };

  } catch (error) {
    console.error("[HeyGen] Exception checking status:", error);
    return {
      status: "failed",
      videoUrl: null,
      progress: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * COMPLETE LIP SYNC VIDEO GENERATION WITH HEYGEN
 * ==============================================
 * 
 * This is the PRIMARY function for generating lip-sync videos.
 * It handles the complete flow:
 * 1. Create talking photo from content image (NOT profile photo!)
 * 2. Generate video with audio
 * 3. Poll for completion
 * 4. Return final video URL
 * 
 * REGRAS ABSOLUTAS:
 * - PROIBIDO usar profile_photo_url
 * - OBRIGATÓRIO ter áudio (não gerar vídeo mudo)
 * - OBRIGATÓRIO usar imagem do conteúdo
 * 
 * @param params - Lip sync parameters
 * @returns Result with video URL or error
 */
export async function generateVideoWithHeyGenLipSync(params: {
  inputImage: string;  // URL of the content image (MUST be visual_asset_url, NOT profile_photo)
  inputAudio: string;  // URL of the ElevenLabs audio file (REQUIRED)
  aspectRatio?: "9:16" | "16:9" | "1:1";
  apiKey: string;
}): Promise<{
  success: boolean;
  videoUrl: string | null;
  videoId: string | null;
  talkingPhotoId: string | null;
  error: string | null;
}> {
  const { inputImage, inputAudio, aspectRatio = "9:16", apiKey } = params;

  // Validações obrigatórias
  if (!apiKey) {
    return {
      success: false,
      videoUrl: null,
      videoId: null,
      talkingPhotoId: null,
      error: "HEYGEN_API_KEY not configured",
    };
  }

  // REGRA: Vídeo sem áudio é PROIBIDO
  if (!inputAudio) {
    return {
      success: false,
      videoUrl: null,
      videoId: null,
      talkingPhotoId: null,
      error: "FORBIDDEN: Cannot generate video without audio. Audio is REQUIRED for lip sync.",
    };
  }

  // REGRA: Proibido usar foto de perfil
  if (inputImage.includes("profile-photos") || inputImage.includes("profile_photo")) {
    return {
      success: false,
      videoUrl: null,
      videoId: null,
      talkingPhotoId: null,
      error: "FORBIDDEN: Cannot use profile photo for video. Use content visual_asset_url instead.",
    };
  }

  console.log("[HeyGen LipSync] Starting complete lip sync pipeline...");
  console.log("[HeyGen LipSync] Input image:", inputImage.substring(0, 80));
  console.log("[HeyGen LipSync] Input audio:", inputAudio.substring(0, 80));

  // Step 1: Create talking photo from content image
  const talkingPhotoResult = await createTalkingPhoto(inputImage, apiKey);
  if (!talkingPhotoResult.success || !talkingPhotoResult.talkingPhotoId) {
    return {
      success: false,
      videoUrl: null,
      videoId: null,
      talkingPhotoId: null,
      error: `Failed to create talking photo: ${talkingPhotoResult.error}`,
    };
  }

  const talkingPhotoId = talkingPhotoResult.talkingPhotoId;
  console.log("[HeyGen LipSync] Talking photo created:", talkingPhotoId);

  // Step 2: Generate video with lip sync
  const generateResult = await generateHeyGenVideo({
    talkingPhotoId,
    audioUrl: inputAudio,
    aspectRatio,
    apiKey,
  });

  if (!generateResult.success || !generateResult.videoId) {
    return {
      success: false,
      videoUrl: null,
      videoId: null,
      talkingPhotoId,
      error: `Failed to start video generation: ${generateResult.error}`,
    };
  }

  const videoId = generateResult.videoId;
  console.log("[HeyGen LipSync] Video generation started:", videoId);

  // Step 3: Poll for completion
  console.log(`[HeyGen LipSync] Polling for video ${videoId} completion...`);
  
  for (let attempt = 0; attempt < HEYGEN_CONFIG.MAX_POLL_ATTEMPTS; attempt++) {
    await new Promise(resolve => setTimeout(resolve, HEYGEN_CONFIG.POLL_INTERVAL_MS));
    
    const statusResult = await checkHeyGenVideoStatus(videoId, apiKey);
    console.log(`[HeyGen LipSync] Status: ${statusResult.status}, progress: ${statusResult.progress}% (attempt ${attempt + 1})`);

    if (statusResult.status === "completed" && statusResult.videoUrl) {
      console.log("[HeyGen LipSync] Video completed successfully!");
      console.log("[HeyGen LipSync] Video URL:", statusResult.videoUrl.substring(0, 80));
      return {
        success: true,
        videoUrl: statusResult.videoUrl,
        videoId,
        talkingPhotoId,
        error: null,
      };
    }

    if (statusResult.status === "failed") {
      console.error("[HeyGen LipSync] Video generation failed:", statusResult.error);
      return {
        success: false,
        videoUrl: null,
        videoId,
        talkingPhotoId,
        error: statusResult.error || "Video generation failed",
      };
    }
  }

  return {
    success: false,
    videoUrl: null,
    videoId,
    talkingPhotoId,
    error: "Timeout waiting for video generation (10 minutes)",
  };
}
