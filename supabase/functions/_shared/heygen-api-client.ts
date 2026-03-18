/**
 * HEYGEN API CLIENT
 * =================
 * 
 * Cliente centralizado para todas as chamadas à API do HeyGen.
 * Suporta: Talking Photo, Photo Avatars, Avatar IV, Templates.
 */

export const HEYGEN_API_BASE = "https://api.heygen.com";

export const HEYGEN_DIMENSIONS = {
  VERTICAL: { width: 1080, height: 1920 },
  HORIZONTAL: { width: 1920, height: 1080 },
  SQUARE: { width: 1080, height: 1080 },
};

export type HeyGenMode = 
  | "AUTO" 
  | "TALKING_PHOTO" 
  | "PHOTO_AVATAR_LOOK" 
  | "PHOTO_AVATAR_LOOK_MOTION" 
  | "AVATAR_IV" 
  | "TEMPLATE";

export type HeyGenJobStatus = "queued" | "running" | "polling" | "success" | "failed";

export interface HeyGenApiResponse<T = unknown> {
  code: number;
  data: T;
  message?: string;
  error?: string;
}

// ============================================
// V2 Video Generate (Talking Photo)
// ============================================

export interface TalkingPhotoVideoRequest {
  video_inputs: Array<{
    character: {
      type: "talking_photo";
      talking_photo_id: string;
    };
    voice: {
      type: "audio";
      audio_url: string;
    };
    background?: {
      type: "color" | "image";
      value: string;
    };
  }>;
  dimension: {
    width: number;
    height: number;
  };
  aspect_ratio?: string;
}

export interface VideoGenerateResponse {
  video_id: string;
}

export interface VideoStatusResponse {
  video_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  video_url?: string;
  thumbnail_url?: string;
  duration?: number;
  error?: string;
}

// ============================================
// Avatar IV
// ============================================

export interface AvatarIVRequest {
  image_url: string;
  audio_url: string;
  dimension?: {
    width: number;
    height: number;
  };
}

// ============================================
// Photo Avatar Group
// ============================================

export interface CreatePhotoAvatarGroupRequest {
  name: string;
  image_urls: string[];
}

export interface AddLooksRequest {
  group_id: string;
  prompt: string;
  orientation?: "vertical" | "horizontal" | "square";
}

export interface AddMotionRequest {
  look_id: string;
  motion_type?: string;
}

// ============================================
// API Client Functions
// ============================================

async function makeHeyGenRequest<T>(
  endpoint: string,
  method: "GET" | "POST" | "DELETE" = "GET",
  body?: unknown,
  apiKey?: string
): Promise<{ success: boolean; data?: T; error?: string; raw?: unknown }> {
  const key = apiKey || Deno.env.get("HEYGEN_API_KEY");
  
  if (!key) {
    return { success: false, error: "HEYGEN_API_KEY not configured" };
  }

  try {
    const response = await fetch(`${HEYGEN_API_BASE}${endpoint}`, {
      method,
      headers: {
        "X-Api-Key": key,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const rawResponse = await response.text();
    let parsed: HeyGenApiResponse<T>;
    
    try {
      parsed = JSON.parse(rawResponse);
    } catch {
      return { 
        success: false, 
        error: `Invalid JSON response: ${rawResponse.substring(0, 200)}`,
        raw: rawResponse 
      };
    }

    if (!response.ok || (parsed.code !== undefined && parsed.code !== 100)) {
      // Handle error being an object (e.g. { code: "avatar_not_found", message: "..." })
      let errorMsg: string;
      if (typeof parsed.error === "object" && parsed.error !== null) {
        const errObj = parsed.error as Record<string, unknown>;
        errorMsg = (errObj.message as string) || (errObj.code as string) || JSON.stringify(parsed.error);
      } else {
        errorMsg = parsed.message || (parsed.error as string) || `HTTP ${response.status}`;
      }
      console.error(`[HeyGen API] Request failed: ${method} ${endpoint} -> status=${response.status}, code=${parsed.code}, error=${errorMsg}, raw=${rawResponse.substring(0, 500)}`);
      return { 
        success: false, 
        error: errorMsg,
        raw: parsed 
      };
    }

    // Handle case where response is 200 but has no code field (different API format)
    // Some HeyGen endpoints return { data: {...} } without a code field
    if (parsed.code === undefined && parsed.data !== undefined) {
      console.log(`[HeyGen API] Response without code field, treating as success: ${rawResponse.substring(0, 200)}`);
      return { success: true, data: parsed.data, raw: parsed };
    }

    return { success: true, data: parsed.data, raw: parsed };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

// ============================================
// Talking Photo Functions
// ============================================

export async function uploadTalkingPhoto(
  imageUrl: string,
  apiKey?: string
): Promise<{ success: boolean; talkingPhotoId?: string; error?: string }> {
  console.log("[HeyGen] Uploading talking photo from:", imageUrl);
  
  const key = apiKey || Deno.env.get("HEYGEN_API_KEY");
  if (!key) {
    return { success: false, error: "HEYGEN_API_KEY not configured" };
  }

  // Try v1 API endpoint first (JSON body with image_url)
  const result = await makeHeyGenRequest<{ talking_photo_id: string }>(
    "/v1/talking_photo",
    "POST",
    { image_url: imageUrl },
    key
  );

  if (result.success && result.data?.talking_photo_id) {
    return { success: true, talkingPhotoId: result.data.talking_photo_id };
  }

  // Fallback: download image and upload as binary to upload.heygen.com
  console.log("[HeyGen] v1/talking_photo failed, trying binary upload to upload.heygen.com...");
  try {
    const imgResponse = await fetch(imageUrl);
    if (!imgResponse.ok) {
      return { success: false, error: `Failed to download image: ${imgResponse.status}` };
    }
    const imgBuffer = await imgResponse.arrayBuffer();
    const contentType = imgResponse.headers.get("content-type") || "image/png";

    const uploadResponse = await fetch("https://upload.heygen.com/v1/talking_photo", {
      method: "POST",
      headers: {
        "X-Api-Key": key,
        "Content-Type": contentType,
      },
      body: imgBuffer,
    });

    const uploadText = await uploadResponse.text();
    let uploadParsed: { code?: number; data?: { talking_photo_id: string }; error?: unknown };
    try {
      uploadParsed = JSON.parse(uploadText);
    } catch {
      return { success: false, error: `Binary upload invalid response: ${uploadText.substring(0, 200)}` };
    }

    if (uploadParsed.data?.talking_photo_id) {
      return { success: true, talkingPhotoId: uploadParsed.data.talking_photo_id };
    }

    return { success: false, error: `Binary upload failed: ${JSON.stringify(uploadParsed.error || uploadText.substring(0, 200))}` };
  } catch (err) {
    return { success: false, error: `Binary upload error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export type HeyGenVoiceOption =
  | { type: "audio"; audio_url: string }
  | { type: "text"; voice_id: string; input_text: string; speed?: number; pitch?: number };

export async function generateTalkingPhotoVideo(
  talkingPhotoId: string,
  voiceConfig: HeyGenVoiceOption | string, // string = legacy audio_url
  dimension = HEYGEN_DIMENSIONS.VERTICAL,
  apiKey?: string,
  options?: { useAvatarIV?: boolean; motionPrompt?: string }
): Promise<{ success: boolean; videoId?: string; error?: string }> {
  // Normalize voice config (backward compat: string = audio_url)
  const voice: Record<string, unknown> = typeof voiceConfig === "string"
    ? { type: "audio", audio_url: voiceConfig }
    : voiceConfig;

  console.log("[HeyGen] Generating talking photo video:", { talkingPhotoId, voiceType: voice.type, useAvatarIV: options?.useAvatarIV });
  
  const videoInput: Record<string, unknown> = {
    character: {
      type: "talking_photo",
      talking_photo_id: talkingPhotoId,
    },
    voice,
  };

  // Enable Avatar IV model for higher quality motion
  if (options?.useAvatarIV) {
    videoInput.use_avatar_iv_model = true;
    // Only add expressive motion prompt if not empty
    if (options.motionPrompt !== "") {
      videoInput.prompt = options.motionPrompt || "Natural human talking with subtle head movements, natural blinking, micro-expressions matching the speech emotion, breathing visible, slight shoulder movements. Cinematic realism.";
      videoInput.keep_original_prompt = true;
    }
  }

  const request = {
    video_inputs: [videoInput],
    dimension,
  };

  const result = await makeHeyGenRequest<VideoGenerateResponse>(
    "/v2/video/generate",
    "POST",
    request,
    apiKey
  );

  if (!result.success || !result.data?.video_id) {
    return { success: false, error: result.error || "No video_id returned" };
  }

  return { success: true, videoId: result.data.video_id };
}

// ============================================
// List Voices
// ============================================

export interface HeyGenVoiceInfo {
  voice_id: string;
  name: string;
  language: string;
  gender: string;
  preview_audio?: string;
  support_pause?: boolean;
  emotion_support?: boolean;
}

export async function listHeyGenVoices(
  apiKey?: string
): Promise<{ success: boolean; voices?: HeyGenVoiceInfo[]; error?: string }> {
  const result = await makeHeyGenRequest<{ voices: HeyGenVoiceInfo[] }>(
    "/v2/voices",
    "GET",
    undefined,
    apiKey
  );

  if (!result.success || !result.data?.voices) {
    return { success: false, error: result.error || "No voices returned" };
  }

  return { success: true, voices: result.data.voices };
}

export async function checkVideoStatus(
  videoId: string,
  apiKey?: string
): Promise<{ 
  success: boolean; 
  status?: "pending" | "processing" | "completed" | "failed"; 
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  error?: string;
}> {
  const result = await makeHeyGenRequest<VideoStatusResponse>(
    `/v1/video_status.get?video_id=${videoId}`,
    "GET",
    undefined,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  const data = result.data!;
  return {
    success: true,
    status: data.status,
    videoUrl: data.video_url,
    thumbnailUrl: data.thumbnail_url,
    duration: data.duration,
    error: data.error,
  };
}

// ============================================
// Avatar IV Functions
// ============================================

/**
 * Upload an image as a HeyGen asset and return the asset_id (image_key).
 * Used for the dedicated Avatar IV endpoint which requires image_key.
 */
export async function uploadHeyGenAsset(
  imageUrl: string,
  apiKey?: string
): Promise<{ success: boolean; assetId?: string; error?: string; errorCode?: string }> {
  const key = apiKey || Deno.env.get("HEYGEN_API_KEY");
  if (!key) return { success: false, error: "HEYGEN_API_KEY not configured" };

  console.log("[HeyGen] Uploading talking photo for Avatar IV from:", imageUrl);

  // === ATTEMPT 1: URL-based JSON API (preferred — matches HeyGen app behavior) ===
  try {
    console.log("[HeyGen] Trying URL-based JSON upload first (v1/talking_photo)...");
    const jsonResult = await makeHeyGenRequest<{ talking_photo_id: string; id?: string }>(
      "/v1/talking_photo",
      "POST",
      { image_url: imageUrl },
      key
    );

    if (jsonResult.success) {
      const assetId = jsonResult.data?.talking_photo_id || jsonResult.data?.id;
      if (assetId) {
        console.log(`[HeyGen] URL-based upload succeeded: ${assetId}`);
        return { success: true, assetId };
      }
    }

    // Check if the URL-based attempt returned NSFW
    const rawError = JSON.stringify(jsonResult.raw || "");
    if (rawError.includes("400168") || rawError.includes("NSFW")) {
      console.warn(`[HeyGen] Image rejected as NSFW via URL-based upload`);
      return { success: false, error: "Imagem rejeitada pelo filtro de conteúdo do HeyGen. Use outra imagem.", errorCode: "NSFW_REJECTED" };
    }

    console.log("[HeyGen] URL-based upload didn't return asset ID, falling back to binary upload...", jsonResult.error);
  } catch (urlErr) {
    console.log("[HeyGen] URL-based upload failed, falling back to binary:", urlErr instanceof Error ? urlErr.message : String(urlErr));
  }

  // === ATTEMPT 2: Binary upload fallback ===
  try {
    const imgResponse = await fetch(imageUrl);
    if (!imgResponse.ok) {
      return { success: false, error: `Failed to download image: ${imgResponse.status}` };
    }
    const imgBuffer = await imgResponse.arrayBuffer();
    const contentType = imgResponse.headers.get("content-type") || "image/png";

    const uploadResponse = await fetch("https://upload.heygen.com/v1/talking_photo", {
      method: "POST",
      headers: {
        "X-Api-Key": key,
        "Content-Type": contentType,
      },
      body: imgBuffer,
    });

    const uploadText = await uploadResponse.text();
    let parsed: { code?: number; message?: string; data?: { id?: string; asset_id?: string; image_key?: string; talking_photo_id?: string }; error?: unknown };
    try {
      parsed = JSON.parse(uploadText);
    } catch {
      return { success: false, error: `Talking photo upload invalid response: ${uploadText.substring(0, 300)}` };
    }

    // Detect NSFW rejection (HeyGen code 400168)
    if (parsed.code === 400168 || (parsed.message && parsed.message.includes("NSFW"))) {
      console.warn(`[HeyGen] Image rejected as NSFW by HeyGen content moderation (binary upload)`);
      return { success: false, error: "Imagem rejeitada pelo filtro de conteúdo do HeyGen. Use outra imagem.", errorCode: "NSFW_REJECTED" };
    }

    const assetId = parsed.data?.talking_photo_id || parsed.data?.id || parsed.data?.asset_id || parsed.data?.image_key;
    if (assetId) {
      console.log(`[HeyGen] Binary upload succeeded: ${assetId}`);
      return { success: true, assetId };
    }

    return { success: false, error: `Talking photo upload failed: ${JSON.stringify(parsed.error || uploadText.substring(0, 300))}` };
  } catch (err) {
    return { success: false, error: `Talking photo upload error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function generateAvatarIVVideo(
  talkingPhotoId: string,
  voiceConfig: HeyGenVoiceOption | string,
  dimension = HEYGEN_DIMENSIONS.VERTICAL,
  apiKey?: string
): Promise<{ success: boolean; videoId?: string; error?: string }> {
  // Build voice object for the standard /v2/video/generate endpoint
  const voiceObj: Record<string, unknown> = {};
  if (typeof voiceConfig === "string") {
    voiceObj.type = "audio";
    voiceObj.audio_url = voiceConfig;
    console.log("[HeyGen] Generating Avatar IV video via /v2/video/generate:", { talkingPhotoId, audioUrl: voiceConfig });
  } else if (voiceConfig.type === "audio") {
    voiceObj.type = "audio";
    voiceObj.audio_url = voiceConfig.audio_url;
    console.log("[HeyGen] Generating Avatar IV video via /v2/video/generate:", { talkingPhotoId, audioUrl: voiceConfig.audio_url });
  } else {
    voiceObj.type = "text";
    voiceObj.voice_id = voiceConfig.voice_id;
    voiceObj.input_text = voiceConfig.input_text;
    console.log("[HeyGen] Generating Avatar IV video via /v2/video/generate with TTS:", { talkingPhotoId, voiceId: voiceConfig.voice_id });
  }

  const body = {
    video_inputs: [
      {
        character: {
          type: "talking_photo",
          talking_photo_id: talkingPhotoId,
          use_avatar_iv_model: true,
        },
        voice: voiceObj,
      },
    ],
    dimension,
    title: `avatar-iv-${Date.now()}`,
  };

  const result = await makeHeyGenRequest<{ video_id: string }>(
    "/v2/video/generate",
    "POST",
    body,
    apiKey
  );

  if (!result.success || !result.data?.video_id) {
    return { success: false, error: result.error || "No video_id returned" };
  }

  return { success: true, videoId: result.data.video_id };
}

// ============================================
// Photo Avatar Group Functions
// ============================================

export async function createPhotoAvatarGroup(
  name: string,
  imageUrls: string[],
  apiKey?: string
): Promise<{ success: boolean; groupId?: string; error?: string }> {
  console.log("[HeyGen] Creating photo avatar group:", name);
  
  const result = await makeHeyGenRequest<{ group_id: string }>(
    "/v2/photo_avatar/group",
    "POST",
    { name, image_urls: imageUrls },
    apiKey
  );

  if (!result.success || !result.data?.group_id) {
    return { success: false, error: result.error || "No group_id returned" };
  }

  return { success: true, groupId: result.data.group_id };
}

export async function trainPhotoAvatarGroup(
  groupId: string,
  apiKey?: string
): Promise<{ success: boolean; jobId?: string; error?: string }> {
  console.log("[HeyGen] Training photo avatar group:", groupId);
  
  const result = await makeHeyGenRequest<{ job_id: string }>(
    `/v2/photo_avatar/group/${groupId}/train`,
    "POST",
    undefined,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, jobId: result.data?.job_id };
}

export async function checkTrainingStatus(
  groupId: string,
  apiKey?: string
): Promise<{ success: boolean; status?: string; error?: string }> {
  const result = await makeHeyGenRequest<{ status: string }>(
    `/v2/photo_avatar/group/${groupId}/training_status`,
    "GET",
    undefined,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, status: result.data?.status };
}

export async function generatePhotoAvatarLook(
  groupId: string,
  prompt: string,
  orientation: "vertical" | "horizontal" | "square" = "vertical",
  apiKey?: string
): Promise<{ success: boolean; lookId?: string; jobId?: string; error?: string }> {
  console.log("[HeyGen] Generating photo avatar look:", { groupId, prompt });
  
  const result = await makeHeyGenRequest<{ look_id?: string; job_id?: string }>(
    `/v2/photo_avatar/group/${groupId}/looks`,
    "POST",
    { prompt, orientation },
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { 
    success: true, 
    lookId: result.data?.look_id,
    jobId: result.data?.job_id 
  };
}

export async function addMotionToLook(
  lookId: string,
  motionType?: string,
  apiKey?: string
): Promise<{ success: boolean; motionId?: string; jobId?: string; error?: string }> {
  console.log("[HeyGen] Adding motion to look:", lookId);
  
  const body: Record<string, unknown> = { look_id: lookId };
  if (motionType) body.motion_type = motionType;
  
  const result = await makeHeyGenRequest<{ motion_id?: string; job_id?: string }>(
    `/v2/photo_avatar/motion`,
    "POST",
    body,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { 
    success: true, 
    motionId: result.data?.motion_id,
    jobId: result.data?.job_id 
  };
}

export async function checkLookGenerationStatus(
  jobId: string,
  apiKey?: string
): Promise<{ success: boolean; status?: string; lookId?: string; error?: string }> {
  const result = await makeHeyGenRequest<{ status: string; look_id?: string }>(
    `/v2/photo_avatar/looks/status/${jobId}`,
    "GET",
    undefined,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { 
    success: true, 
    status: result.data?.status,
    lookId: result.data?.look_id 
  };
}

// ============================================
// List Avatars (Debug/Audit)
// ============================================

export async function listAvatars(
  apiKey?: string
): Promise<{ success: boolean; avatars?: unknown[]; error?: string }> {
  const result = await makeHeyGenRequest<{ avatars: unknown[] }>(
    "/v2/avatars",
    "GET",
    undefined,
    apiKey
  );

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, avatars: result.data?.avatars || [] };
}

// ============================================
// Test Connection
// ============================================

export async function testConnection(
  apiKey?: string
): Promise<{ success: boolean; error?: string }> {
  const result = await listAvatars(apiKey);
  return { success: result.success, error: result.error };
}

// ============================================
// Polling Helper
// ============================================

export async function pollVideoUntilComplete(
  videoId: string,
  maxAttempts = 60,
  intervalMs = 5000,
  apiKey?: string
): Promise<{ 
  success: boolean; 
  videoUrl?: string; 
  thumbnailUrl?: string;
  duration?: number;
  error?: string;
}> {
  console.log(`[HeyGen] Starting poll for video ${videoId}, max ${maxAttempts} attempts`);
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await checkVideoStatus(videoId, apiKey);
    
    if (!result.success) {
      console.error(`[HeyGen] Poll attempt ${attempt} failed:`, result.error);
      // Continue polling unless it's a critical error
      if (attempt === maxAttempts) {
        return { success: false, error: result.error };
      }
      await new Promise(resolve => setTimeout(resolve, intervalMs));
      continue;
    }

    console.log(`[HeyGen] Poll attempt ${attempt}: status=${result.status}`);

    if (result.status === "completed") {
      return { 
        success: true, 
        videoUrl: result.videoUrl,
        thumbnailUrl: result.thumbnailUrl,
        duration: result.duration,
      };
    }

    if (result.status === "failed") {
      return { success: false, error: result.error || "Video generation failed" };
    }

    // Still pending or processing
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }

  return { success: false, error: "Polling timeout exceeded" };
}
