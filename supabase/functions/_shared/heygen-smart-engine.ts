/**
 * HEYGEN SMART CHOICE ENGINE
 * ==========================
 * 
 * Motor de escolha inteligente que seleciona automaticamente
 * o melhor método HeyGen baseado no contexto.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  HeyGenMode,
  uploadTalkingPhoto,
  uploadHeyGenAsset,
  generateTalkingPhotoVideo,
  generateAvatarIVVideo,
  generatePhotoAvatarLook,
  addMotionToLook,
  pollVideoUntilComplete,
  checkLookGenerationStatus,
  createPhotoAvatarGroup,
  trainPhotoAvatarGroup,
  HEYGEN_DIMENSIONS,
} from "./heygen-api-client.ts";
import {
  resolveInfluencerVoice,
  generateAudioWithResolvedVoice,
  type VoiceResolveResult,
} from "./voice-resolver.ts";

export interface GenerateReelRequest {
  influencerId: string;
  imageUrl: string;
  audioUrl?: string; // Now optional — will be generated if not provided
  scriptText?: string; // Text to generate audio from
  contentItemId?: string;
  forceMode?: HeyGenMode;
  priority?: "speed" | "quality";
  allowFallbackVoice?: boolean; // Admin-only override
  useExpressiveMotion?: boolean; // Toggle Avatar IV expressive motion prompt
  resolution?: "720" | "1080"; // Output resolution
  // HeyGen native TTS options
  heygenVoiceId?: string; // If set, uses HeyGen's native TTS instead of ElevenLabs
  heygenVoiceSpeed?: number;
}

export interface GenerateReelResult {
  success: boolean;
  jobId?: string;
  videoUrl?: string;
  mode?: HeyGenMode;
  fallbackCount?: number;
  riskScore?: number;
  error?: string;
  errorCode?: string;
  voiceResolution?: VoiceResolveResult;
  audioUrl?: string;
}

interface HeyGenProfile {
  id: string;
  influencer_id: string;
  heygen_avatar_group_id: string | null;
  training_status: string;
  last_trained_at: string | null;
  notes: string | null;
  updated_at?: string;
}

interface GlobalPrompt {
  key: string;
  value: string;
}

// ============================================
// Smart Engine Core
// ============================================

/**
 * Busca a foto âncora do influencer para usar no HeyGen
 */
export async function getInfluencerAnchorPhoto(influencerId: string): Promise<string | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data: influencer } = await supabase
    .from("influencers")
    .select("profile_photo_url, identity_reference_url, anchor_images")
    .eq("id", influencerId)
    .single();

  if (!influencer) return null;

  // Prioridade: identity_reference_url > anchor_images.closeup > profile_photo_url
  if (influencer.identity_reference_url) {
    return influencer.identity_reference_url;
  }

  // Tentar pegar âncora do identity pack
  const anchorImages = influencer.anchor_images as Record<string, string> | null;
  if (anchorImages?.closeup) {
    return anchorImages.closeup;
  }
  if (anchorImages?.medium) {
    return anchorImages.medium;
  }

  return influencer.profile_photo_url || null;
}

/**
 * Verifica se o influencer já tem avatar treinado no HeyGen
 */
export async function getHeyGenProfile(influencerId: string): Promise<HeyGenProfile | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data: profile } = await supabase
    .from("heygen_profiles")
    .select("*")
    .eq("influencer_id", influencerId)
    .single();

  return profile || null;
}

/**
 * Cria ou atualiza perfil HeyGen para um influencer
 */
async function ensureHeyGenProfile(
  influencerId: string,
  updates: Partial<HeyGenProfile>
): Promise<string> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const existing = await getHeyGenProfile(influencerId);

  if (existing) {
    await supabase
      .from("heygen_profiles")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    return existing.id;
  }

  const { data: newProfile } = await supabase
    .from("heygen_profiles")
    .insert({
      influencer_id: influencerId,
      training_status: "not_started",
      ...updates,
    })
    .select()
    .single();

  return newProfile?.id || "";
}

/**
 * Treina avatar HeyGen usando a foto âncora do influencer
 * ISSO SÓ PRECISA SER FEITO UMA VEZ POR INFLUENCER
 */
export async function trainInfluencerAvatar(
  influencerId: string,
  forceRetrain = false
): Promise<{ success: boolean; groupId?: string; error?: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log(`[SmartEngine] Checking avatar training for influencer ${influencerId}`);

  // Verificar se já tem avatar treinado
  const profile = await getHeyGenProfile(influencerId);
  
  if (profile?.training_status === "ready" && profile?.heygen_avatar_group_id && !forceRetrain) {
    console.log(`[SmartEngine] Influencer already has trained avatar: ${profile.heygen_avatar_group_id}`);
    return { success: true, groupId: profile.heygen_avatar_group_id };
  }

  if (profile?.training_status === "training") {
    console.log(`[SmartEngine] Training already in progress`);
    return { success: false, error: "Training already in progress" };
  }

  // Buscar foto âncora
  const anchorPhoto = await getInfluencerAnchorPhoto(influencerId);
  if (!anchorPhoto) {
    return { success: false, error: "No anchor photo found for influencer" };
  }

  // Buscar info do influencer para o nome do grupo
  const { data: influencer } = await supabase
    .from("influencers")
    .select("name, handle")
    .eq("id", influencerId)
    .single();

  const groupName = `InfluencerOS_${influencer?.handle || influencerId}_${Date.now()}`;

  // Marcar como treinando
  await ensureHeyGenProfile(influencerId, {
    training_status: "training",
    notes: `Training started at ${new Date().toISOString()}`,
  });

  // Criar grupo de avatar com a foto âncora
  const createResult = await createPhotoAvatarGroup(groupName, [anchorPhoto]);
  
  if (!createResult.success || !createResult.groupId) {
    await ensureHeyGenProfile(influencerId, {
      training_status: "failed",
      notes: `Group creation failed: ${createResult.error}`,
    });
    return { success: false, error: createResult.error };
  }

  // Salvar groupId
  await ensureHeyGenProfile(influencerId, {
    heygen_avatar_group_id: createResult.groupId,
    notes: `Group created: ${createResult.groupId}`,
  });

  // Iniciar treinamento
  const trainResult = await trainPhotoAvatarGroup(createResult.groupId);
  
  if (!trainResult.success) {
    await ensureHeyGenProfile(influencerId, {
      training_status: "failed",
      notes: `Training failed: ${trainResult.error}`,
    });
    return { success: false, error: trainResult.error };
  }

  console.log(`[SmartEngine] Avatar training started for ${groupName}`);
  
  return { success: true, groupId: createResult.groupId };
}

export async function determineOptimalMode(
  influencerId: string,
  priority: "speed" | "quality" = "quality"
): Promise<HeyGenMode> {
  // Check if influencer has trained avatar group
  const profile = await getHeyGenProfile(influencerId);

  const hasTrainedGroup = profile?.training_status === "ready" && 
                          profile?.heygen_avatar_group_id;

  // Speed priority: use TALKING_PHOTO (fastest)
  if (priority === "speed") {
    return "TALKING_PHOTO";
  }

  // Quality priority: prefer trained Photo Avatar, then TALKING_PHOTO with anchor
  if (hasTrainedGroup) {
    // Has trained group - can use Photo Avatar with Look + Motion
    return "PHOTO_AVATAR_LOOK_MOTION";
  }

  // Sem avatar treinado - usar TALKING_PHOTO com a foto âncora
  // (Avatar IV tem problemas de consistência facial)
  return "TALKING_PHOTO";
}

export async function getGlobalPrompt(key: string): Promise<string | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data } = await supabase
    .from("heygen_prompts_global")
    .select("value")
    .eq("key", key)
    .single();

  return data?.value || null;
}

// ============================================
// Pipeline Executors
// ============================================

async function executeTalkingPhotoPipeline(
  imageUrl: string,
  audioUrl: string,
  existingTalkingPhotoId?: string
): Promise<{ success: boolean; videoId?: string; videoUrl?: string; talkingPhotoId?: string; error?: string }> {
  console.log("[SmartEngine] Executing TALKING_PHOTO pipeline (async - no polling)");
  
  let talkingPhotoId = existingTalkingPhotoId;

  // Step 1: Upload talking photo if needed
  if (!talkingPhotoId) {
    const uploadResult = await uploadTalkingPhoto(imageUrl);
    if (!uploadResult.success) {
      return { success: false, error: `Upload failed: ${uploadResult.error}` };
    }
    talkingPhotoId = uploadResult.talkingPhotoId;
  }

  // Step 2: Generate video (returns video_id immediately, NO polling)
  const generateResult = await generateTalkingPhotoVideo(
    talkingPhotoId!,
    audioUrl,
    HEYGEN_DIMENSIONS.VERTICAL
  );

  if (!generateResult.success || !generateResult.videoId) {
    return { success: false, error: `Generate failed: ${generateResult.error}`, talkingPhotoId };
  }

  // Return video_id for async polling later
  return { 
    success: true, 
    videoId: generateResult.videoId,
    talkingPhotoId 
  };
}

async function executeAvatarIVPipeline(
  imageUrl: string,
  voiceConfig: import("./heygen-api-client.ts").HeyGenVoiceOption | string,
  dimension = HEYGEN_DIMENSIONS.VERTICAL,
  _useExpressiveMotion = true
): Promise<{ success: boolean; videoId?: string; videoUrl?: string; talkingPhotoId?: string; error?: string; errorCode?: string }> {
  console.log("[SmartEngine] Executing AVATAR_IV pipeline via /v2/video/generate with use_avatar_iv_model");

  // Step 1: Upload image as talking photo to get talking_photo_id
  const uploadResult = await uploadHeyGenAsset(imageUrl);
  if (!uploadResult.success || !uploadResult.assetId) {
    return { success: false, error: `Talking photo upload failed: ${uploadResult.error}`, errorCode: uploadResult.errorCode };
  }

  console.log(`[SmartEngine] Image uploaded as talking photo: ${uploadResult.assetId}`);

  // Step 2: Use the standard /v2/video/generate endpoint with use_avatar_iv_model
  const generateResult = await generateAvatarIVVideo(uploadResult.assetId, voiceConfig, dimension);

  if (!generateResult.success || !generateResult.videoId) {
    return { success: false, error: `Avatar IV generate failed: ${generateResult.error}` };
  }

  console.log(`[SmartEngine] Avatar IV video submitted via /v2/video/generate. videoId=${generateResult.videoId}`);

  // Return video_id for async polling later
  return { success: true, videoId: generateResult.videoId };
}

async function executePhotoAvatarLookMotionPipeline(
  imageUrl: string,
  audioUrl: string,
  groupId: string,
  lookPrompt: string
): Promise<{ success: boolean; videoUrl?: string; lookId?: string; motionId?: string; error?: string }> {
  console.log("[SmartEngine] Executing PHOTO_AVATAR_LOOK_MOTION pipeline");

  // Step 1: Generate Look with prompt
  const lookResult = await generatePhotoAvatarLook(groupId, lookPrompt, "vertical");
  
  if (!lookResult.success) {
    return { success: false, error: `Look generation failed: ${lookResult.error}` };
  }

  // Step 2: Poll for look completion
  let lookId = lookResult.lookId;
  if (!lookId && lookResult.jobId) {
    // Need to poll for look completion
    for (let i = 0; i < 30; i++) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      const statusResult = await checkLookGenerationStatus(lookResult.jobId!);
      if (statusResult.status === "completed" && statusResult.lookId) {
        lookId = statusResult.lookId;
        break;
      }
      if (statusResult.status === "failed") {
        return { success: false, error: "Look generation failed" };
      }
    }
  }

  if (!lookId) {
    return { success: false, error: "Look ID not obtained after polling" };
  }

  // Step 3: Add Motion to look
  const motionResult = await addMotionToLook(lookId);
  
  if (!motionResult.success) {
    console.warn("[SmartEngine] Motion failed, continuing with look only:", motionResult.error);
    // Continue without motion - use look directly
  }

  // Step 4: Generate video with the look/motion talking photo
  const talkingPhotoId = motionResult.motionId || lookId;
  
  const generateResult = await generateTalkingPhotoVideo(
    talkingPhotoId,
    audioUrl,
    HEYGEN_DIMENSIONS.VERTICAL
  );

  if (!generateResult.success) {
    return { success: false, error: `Video generate failed: ${generateResult.error}` };
  }

  // Step 5: Poll for video completion
  const pollResult = await pollVideoUntilComplete(generateResult.videoId!);

  if (!pollResult.success) {
    return { success: false, error: `Poll failed: ${pollResult.error}` };
  }

  return { 
    success: true, 
    videoUrl: pollResult.videoUrl,
    lookId,
    motionId: motionResult.motionId,
  };
}

// ============================================
// Main Generate Reel Function
// ============================================

export async function generateReelWithSmartEngine(
  request: GenerateReelRequest
): Promise<GenerateReelResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // ============================================
  // STEP 0: VOICE RESOLUTION
  // ============================================
  let audioUrl = request.audioUrl;
  let voiceResolution: VoiceResolveResult | undefined;
  let heygenVoiceConfig: import("./heygen-api-client.ts").HeyGenVoiceOption | undefined;

  // MODE A: HeyGen native TTS — skip ElevenLabs entirely
  if (request.heygenVoiceId) {
    console.log(`[SmartEngine] Using HeyGen native TTS: voice_id=${request.heygenVoiceId}`);
    
    // Get script text
    let scriptText = request.scriptText;
    if (!scriptText && request.contentItemId) {
      const { data: contentItem } = await supabase
        .from("content_items")
        .select("video_script_text")
        .eq("id", request.contentItemId)
        .single();
      scriptText = contentItem?.video_script_text || null;
    }

    if (!scriptText) {
      return {
        success: false,
        error: "Nenhum texto/script fornecido para gerar áudio via HeyGen TTS.",
        errorCode: "NO_SCRIPT_TEXT",
      };
    }

    heygenVoiceConfig = {
      type: "text",
      voice_id: request.heygenVoiceId,
      input_text: scriptText,
      speed: request.heygenVoiceSpeed,
    };
  }
  // MODE B: Custom uploaded audio
  else if (audioUrl) {
    console.log(`[SmartEngine] Using custom audio: ${audioUrl}`);
    // audioUrl already set, nothing to do
  }
  // MODE C: ElevenLabs TTS
  else {
    // Resolve voice
    voiceResolution = await resolveInfluencerVoice(request.influencerId, {
      allow_fallback_voice: request.allowFallbackVoice ?? false,
    });

    console.log(`[SmartEngine] Voice resolution: mode=${voiceResolution.mode}, voice=${voiceResolution.voice_id}, reason=${voiceResolution.reason}`);

    // Block if no voice configured
    if (voiceResolution.mode === "REQUIRE_VOICE_SETUP") {
      const { data: failedJob } = await supabase
        .from("heygen_jobs")
        .insert({
          influencer_id: request.influencerId,
          content_item_id: request.contentItemId,
          mode: request.forceMode || "AUTO",
          status: "failed",
          error_message: "Influencer sem voz ativa. Configure uma voz para gerar vídeos.",
          request_payload: {
            imageUrl: request.imageUrl,
            scriptText: request.scriptText?.substring(0, 200),
            voiceResolution,
          },
          response_payload: { code: "VOICE_NOT_CONFIGURED" },
        })
        .select()
        .single();

      if (request.contentItemId) {
        await supabase
          .from("content_items")
          .update({
            video_status: "Failed",
            video_error: "Influencer sem voz ativa. Configure uma voz para gerar vídeos.",
          })
          .eq("id", request.contentItemId);
      }

      return {
        success: false,
        jobId: failedJob?.id,
        error: "Influencer sem voz ativa. Configure uma voz para gerar vídeos.",
        errorCode: "VOICE_NOT_CONFIGURED",
        voiceResolution,
      };
    }

    // Generate audio with resolved voice
    const scriptText = request.scriptText;
    if (!scriptText) {
      let script: string | null = null;
      if (request.contentItemId) {
        const { data: contentItem } = await supabase
          .from("content_items")
          .select("video_script_text")
          .eq("id", request.contentItemId)
          .single();
        script = contentItem?.video_script_text || null;
      }

      if (!script) {
        return {
          success: false,
          error: "Nenhum texto/script fornecido para gerar áudio.",
          errorCode: "NO_SCRIPT_TEXT",
          voiceResolution,
        };
      }

      const audioResult = await generateAudioWithResolvedVoice(
        voiceResolution.voice_id!,
        script,
        request.influencerId
      );

      if (!audioResult.success) {
        return {
          success: false,
          error: `Falha ao gerar áudio: ${audioResult.error}`,
          errorCode: "TTS_FAILED",
          voiceResolution,
        };
      }

      audioUrl = audioResult.audioUrl!;
    } else {
      const audioResult = await generateAudioWithResolvedVoice(
        voiceResolution.voice_id!,
        scriptText,
        request.influencerId
      );

      if (!audioResult.success) {
        return {
          success: false,
          error: `Falha ao gerar áudio: ${audioResult.error}`,
          errorCode: "TTS_FAILED",
          voiceResolution,
        };
      }

      audioUrl = audioResult.audioUrl!;
    }

    console.log(`[SmartEngine] Audio generated: ${audioUrl}`);
  }

  // ============================================
  // STEP 1: Use the provided image directly (NO anchor photo override, NO avatar training)
  // The image_url from the content item IS the image to use.
  // ============================================
  const imageToUse = request.imageUrl;
  console.log(`[SmartEngine] Using provided image for video (no avatar creation): ${imageToUse}`);

  // ============================================
  // STEP 3: Create job record
  // ============================================
  const { data: job, error: jobError } = await supabase
    .from("heygen_jobs")
    .insert({
      influencer_id: request.influencerId,
      content_item_id: request.contentItemId,
      mode: request.forceMode || "AUTO",
      status: "queued",
      request_payload: {
        imageUrl: imageToUse,
        originalImageUrl: request.imageUrl,
        audioUrl,
        priority: request.priority,
        usedAnchorPhoto: false,
        autoTrainTriggered: false,
        voiceResolution: voiceResolution ? {
          mode: voiceResolution.mode,
          voice_id: voiceResolution.voice_id,
          voice_name: voiceResolution.voice_name,
          reason: voiceResolution.reason,
        } : undefined,
      },
    })
    .select()
    .single();

  if (jobError || !job) {
    return { success: false, error: `Failed to create job: ${jobError?.message}` };
  }

  const jobId = job.id;
  let fallbackCount = 0;
  let riskScore = 0;
  let lastError: string | undefined;
  let lastErrorCode: string | undefined;

  // ALWAYS use AVATAR_IV — never fallback to Engine III (Talking Photo)
  const mode: HeyGenMode = "AVATAR_IV";
  console.log(`[SmartEngine] Using AVATAR_IV (always — no fallback to Engine III)`);

  // Update job to running
  await supabase
    .from("heygen_jobs")
    .update({ status: "running", mode })
    .eq("id", jobId);

  // No fallback — Avatar IV only
  const modeOrder: HeyGenMode[] = ["AVATAR_IV"];

  for (const currentMode of modeOrder) {
    console.log(`[SmartEngine] Trying mode: ${currentMode} (fallback #${fallbackCount})`);
    
    await supabase
      .from("heygen_jobs")
      .update({ 
        status: "running", 
        mode: currentMode,
        fallback_count: fallbackCount,
      })
      .eq("id", jobId);

    let result: { success: boolean; videoId?: string; videoUrl?: string; talkingPhotoId?: string; error?: string; errorCode?: string };

    try {
      switch (currentMode) {
        case "TALKING_PHOTO":
          result = await executeTalkingPhotoPipeline(imageToUse, audioUrl!);
          break;

        case "AVATAR_IV": {
          const dim = request.resolution === "720" 
            ? { width: 720, height: 1280 } 
            : HEYGEN_DIMENSIONS.VERTICAL;
          const voiceArg = heygenVoiceConfig || audioUrl!;
          result = await executeAvatarIVPipeline(imageToUse, voiceArg, dim, request.useExpressiveMotion !== false);
          break;
        }

        default:
          result = { success: false, error: `Unknown mode: ${currentMode}` };
      }
    } catch (error) {
      result = { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }

    if (result.success && result.videoId) {
      // Job submitted to HeyGen — save video_id and set status to "polling"
      // A separate poller function will check HeyGen for completion
      await supabase
        .from("heygen_jobs")
        .update({
          status: "polling",
          mode: currentMode,
          heygen_video_id: result.videoId,
          talking_photo_id: result.talkingPhotoId,
          fallback_count: fallbackCount,
          risk_score: riskScore,
          response_payload: {
            videoId: result.videoId,
            voiceResolution: voiceResolution ? {
              mode: voiceResolution.mode,
              voice_id: voiceResolution.voice_id,
              voice_name: voiceResolution.voice_name,
              reason: voiceResolution.reason,
            } : undefined,
            audioUrl,
          },
        })
        .eq("id", jobId);

      // Update content_item status to "processing" (video is being rendered)
      if (request.contentItemId) {
        await supabase
          .from("content_items")
          .update({
            video_status: "Generating",
            video_error: null,
            voice_audio_url: audioUrl,
            voice_status: "ready",
          })
          .eq("id", request.contentItemId);
      }

      console.log(`[SmartEngine] Video submitted to HeyGen. video_id=${result.videoId}, job_id=${jobId}. Poller will check completion.`);

      return {
        success: true,
        jobId,
        mode: currentMode,
        fallbackCount,
        riskScore,
        voiceResolution,
        audioUrl,
      };
    }

    // Failed - prepare for fallback
    lastError = result.error;
    lastErrorCode = result.errorCode;
    fallbackCount++;
    riskScore += 10;
    console.warn(`[SmartEngine] Mode ${currentMode} failed: ${result.error} (errorCode: ${result.errorCode || 'none'})`);
  }

  // All modes failed
  await supabase
    .from("heygen_jobs")
    .update({
      status: "failed",
      error_message: lastError || "All modes failed",
      fallback_count: fallbackCount,
      risk_score: riskScore,
    })
    .eq("id", jobId);

  // Update content_item if provided
  if (request.contentItemId) {
    await supabase
      .from("content_items")
      .update({
        video_status: "Failed",
        video_error: lastError || "HeyGen generation failed",
      })
      .eq("id", request.contentItemId);
  }

  return {
    success: false,
    jobId,
    error: lastError || "All modes failed",
    errorCode: lastErrorCode,
    fallbackCount,
    riskScore,
  };
}
