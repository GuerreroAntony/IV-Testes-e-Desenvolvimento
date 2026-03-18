import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  sanitizeRunwayPrompt, 
  buildCompactVideoPrompt, 
  generateVideoWithLipSync,
  generateVideoWithImageToVideo,
  RUNWAY_CONFIG 
} from "../_shared/runway-utils.ts";
import { generateVideoWithHeyGenLipSync } from "../_shared/heygen-utils.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RUNWAY_API_KEY = Deno.env.get("RUNWAY_API_KEY");
const HEYGEN_API_KEY = Deno.env.get("HEYGEN_API_KEY");
const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

type VideoMode = 'narration' | 'talking_head';

// =============================================================================
// DETERMINE VIDEO MODE - Decides between narration and talking_head
// =============================================================================
function determineVideoMode(params: {
  executionMode: 'narration_only' | 'talking_head_only' | 'mixed_auto';
  lastVideoMode: string | null;
  identityPackStatus: string | null;
  similarityThreshold: number;
  requiredSimilarity: number;
}): { mode: VideoMode; reason: string } {
  const { executionMode, lastVideoMode, identityPackStatus, similarityThreshold, requiredSimilarity } = params;

  // Check if talking_head is even possible
  const canDoTalkingHead = 
    identityPackStatus === 'Ready' && 
    similarityThreshold >= requiredSimilarity;

  if (executionMode === 'narration_only') {
    return { mode: 'narration', reason: 'Mode set to narration_only' };
  }

  if (executionMode === 'talking_head_only') {
    if (!canDoTalkingHead) {
      console.log("[VideoMode] Talking head requested but not possible, falling back to narration");
      return { 
        mode: 'narration', 
        reason: `Fallback: Identity Pack not ready or similarity ${similarityThreshold} < ${requiredSimilarity}` 
      };
    }
    return { mode: 'talking_head', reason: 'Mode set to talking_head_only' };
  }

  // mixed_auto: alternate between modes
  if (executionMode === 'mixed_auto') {
    // If last was narration (or null), try talking_head
    if (lastVideoMode !== 'talking_head') {
      if (canDoTalkingHead) {
        return { mode: 'talking_head', reason: 'Mixed auto: alternating to talking_head' };
      }
      return { mode: 'narration', reason: 'Mixed auto: cannot do talking_head, using narration' };
    }
    // Last was talking_head, now do narration
    return { mode: 'narration', reason: 'Mixed auto: alternating to narration' };
  }

  return { mode: 'narration', reason: 'Default fallback' };
}

// =============================================================================
// BUILD VIDEO PROMPT - Uses shared buildCompactVideoPrompt (for narration only)
// =============================================================================
function buildVideoPrompt(params: {
  influencerName: string;
  gender: string;
  niche: string;
  language: string;
  topic: string;
  caption: string;
  personaVoiceStyle?: string;
  personaPersonality?: string;
  campaignPrompt?: string;
  brandLogoUrl?: string;
  brandProductImages?: string[];
  lastPrompts?: string[];
  lastPoses?: string[];
  videoMode: VideoMode;
}): string {
  // Delegate to the shared moderation-safe function
  return buildCompactVideoPrompt({
    influencerName: params.influencerName,
    gender: params.gender,
    niche: params.niche,
    caption: params.caption,
    videoMode: params.videoMode as 'talking_head' | 'narration' | 'mixed',
  });
}

// =============================================================================
// BUILD VIDEO SCRIPT - Roteiro falado para vídeo (5-10 segundos, max 220 chars)
// =============================================================================
// REGRAS OBRIGATÓRIAS:
// - Sempre em primeira pessoa
// - Linguagem natural, falada
// - Sem hashtags, sem CTA técnico, sem texto visual
// - Máximo 220 caracteres
// - Baseado no texto do conteúdo + persona resumida
// =============================================================================
function buildVideoScript(params: {
  caption: string;
  topic?: string;
  language: string;
  personaName?: string;
  personaVoiceStyle?: string;
  targetDurationSeconds?: number;
}): string {
  const { 
    caption, 
    topic,
    language, 
    personaName,
    personaVoiceStyle, 
    targetDurationSeconds = 7 
  } = params;

  const isPortuguese = language === "pt-BR";
  const MAX_CHARS = 220; // Limite absoluto

  // Clean the caption - remove hashtags, mentions, links, emojis
  let script = caption
    .replace(/#\w+/g, "")
    .replace(/@\w+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F600}-\u{1F64F}]/gu, "") // Emoticons
    .replace(/[\u{1F300}-\u{1F5FF}]/gu, "") // Symbols & Pictographs  
    .replace(/[\u{1F680}-\u{1F6FF}]/gu, "") // Transport & Map
    .replace(/[\u{2600}-\u{26FF}]/gu, "")   // Misc symbols
    .replace(/[\u{2700}-\u{27BF}]/gu, "")   // Dingbats
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Target ~13 chars per second for natural speech pace (5-10s = 65-130 chars ideal)
  const charsPerSecond = 13;
  const maxChars = Math.min(targetDurationSeconds * charsPerSecond, MAX_CHARS);
  
  if (script.length > maxChars) {
    // Find natural break point - prefer complete sentences
    const sentences = script.split(/(?<=[.!?])\s+/);
    script = "";
    
    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      if ((script + " " + trimmedSentence).trim().length <= maxChars) {
        script = (script + " " + trimmedSentence).trim();
      } else {
        break;
      }
    }
    
    // If we got nothing or too short, take first part
    if (script.length < 20 && sentences.length > 0) {
      script = sentences[0].trim();
      if (script.length > maxChars) {
        script = script.substring(0, maxChars - 3) + "...";
      }
    }
  }

  // Ensure it ends with proper punctuation for natural speech
  script = script.trim();
  if (script && !script.match(/[.!?…]$/)) {
    script += ".";
  }

  // If still too short or empty, generate a natural fallback based on persona style
  if (script.length < 15) {
    if (personaVoiceStyle?.toLowerCase().includes("energetic") || personaVoiceStyle?.toLowerCase().includes("animado")) {
      script = isPortuguese 
        ? "Olha só que incrível! Vem conferir isso comigo."
        : "Check this out! This is amazing.";
    } else if (personaVoiceStyle?.toLowerCase().includes("calm") || personaVoiceStyle?.toLowerCase().includes("calmo")) {
      script = isPortuguese 
        ? "Deixa eu te mostrar algo especial."
        : "Let me show you something special.";
    } else {
      script = isPortuguese 
        ? "Vem ver esse conteúdo que preparei pra você."
        : "Come see this content I prepared for you.";
    }
  }

  // Add natural speech markers for better TTS (subtle pauses)
  script = script.replace(/,\s*/g, ", "); // Ensure comma spacing for natural pause

  // Final trim to MAX_CHARS
  if (script.length > MAX_CHARS) {
    script = script.substring(0, MAX_CHARS - 3) + "...";
  }
  
  return script;
}

// =============================================================================
// GENERATE VOICE WITH ELEVENLABS - Text-to-speech
// Returns audio buffer AND uploads to storage for public URL
// =============================================================================
async function generateVoiceWithElevenLabs(
  text: string,
  voiceId: string,
  language: string = "pt-BR",
  supabase: any,
  influencerId: string
): Promise<{ success: boolean; audioBuffer: ArrayBuffer | null; audioUrl: string | null; error: string | null }> {
  if (!ELEVENLABS_API_KEY) {
    return { success: false, audioBuffer: null, audioUrl: null, error: "ELEVENLABS_API_KEY not configured" };
  }

  try {
    console.log("[ElevenLabs] Generating voice for:", text.substring(0, 50));
    
    // Optimized voice settings for natural, human-like speech
    const voiceSettings = {
      stability: 0.65,
      similarity_boost: 0.80,
      style: 0.35,
      use_speaker_boost: true,
      speed: 1.0,
    };
    
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: voiceSettings,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[ElevenLabs] TTS failed:", response.status, errorText);
      return { success: false, audioBuffer: null, audioUrl: null, error: `ElevenLabs API error: ${response.status}` };
    }

    const audioBuffer = await response.arrayBuffer();
    console.log("[ElevenLabs] Audio generated, size:", audioBuffer.byteLength, "bytes");

    // Upload to storage to get a public URL (required for Runway Lip Sync)
    const audioFileName = `voice_${influencerId}_${Date.now()}.mp3`;
    const audioBlob = new Blob([audioBuffer], { type: "audio/mpeg" });

    const { error: audioUploadError } = await supabase.storage
      .from("visual-assets")
      .upload(`audio/${audioFileName}`, audioBlob, {
        contentType: "audio/mpeg",
        upsert: true,
      });

    if (audioUploadError) {
      console.error("[ElevenLabs] Audio upload failed:", audioUploadError.message);
      return { success: false, audioBuffer, audioUrl: null, error: `Audio upload failed: ${audioUploadError.message}` };
    }

    const { data: audioPublicUrl } = supabase.storage
      .from("visual-assets")
      .getPublicUrl(`audio/${audioFileName}`);
    
    const audioUrl = audioPublicUrl.publicUrl;
    console.log("[ElevenLabs] Audio uploaded:", audioUrl);
    
    return { success: true, audioBuffer, audioUrl, error: null };

  } catch (error) {
    console.error("[ElevenLabs] Exception:", error);
    return { 
      success: false, 
      audioBuffer: null, 
      audioUrl: null,
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const correlationId = crypto.randomUUID().substring(0, 8);

  try {
    const { contentItemId, generateVoice = true, isTest = false, forceGenerate = false } = await req.json();
    
    console.log(`[${correlationId}] Starting VideoShort LIP SYNC pipeline for parent content: ${contentItemId}`);

    // ==========================================================================
    // Check settings
    // ==========================================================================
    const { data: settings } = await supabase
      .from("settings")
      .select("economy_mode, video_generation_enabled, runway_enabled, video_daily_cap_per_influencer, elevenlabs_enabled, video_execution_mode, talking_head_similarity_min")
      .limit(1)
      .single();

    const economyMode = settings?.economy_mode !== false;
    const videoEnabled = settings?.video_generation_enabled !== false;
    const runwayEnabled = settings?.runway_enabled !== false;
    const dailyCap = settings?.video_daily_cap_per_influencer || 3;
    const elevenLabsEnabled = settings?.elevenlabs_enabled !== false;
    const executionMode = settings?.video_execution_mode || 'talking_head_only'; // Default to talking_head for lip sync
    const talkingHeadSimilarityMin = settings?.talking_head_similarity_min || 0.95;

    // Respect economy_mode unless forced or test
    if (economyMode && !isTest && !forceGenerate) {
      console.log(`[${correlationId}] Economy mode active - skipping`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "economy_mode_active",
          message: "Video generation skipped due to economy mode. Use forceGenerate=true for manual generation.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!videoEnabled || !runwayEnabled) {
      console.log(`[${correlationId}] Video generation disabled in settings`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "video_generation_disabled",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==========================================================================
    // STEP 0: Load parent content, influencer, voice profile
    // ==========================================================================
    const { data: parentContent, error: contentError } = await supabase
      .from("content_items")
      .select("*, campaigns(*)")
      .eq("id", contentItemId)
      .single();

    if (contentError || !parentContent) {
      throw new Error("Parent content item not found");
    }

    // CRITICAL: Video MUST use visual_asset_url from the content, NOT profile photo
    if (!parentContent.visual_asset_url) {
      console.log(`[${correlationId}] BLOCKED: No visual_asset_url - cannot generate video without content image`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "no_content_image",
          message: "Cannot generate video: parent content has no image (visual_asset_url). Generate or upload an image first.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check content approval
    if (parentContent.approval_status === 'Rejected' || parentContent.status === 'Failed') {
      console.log(`[${correlationId}] BLOCKED: Content is rejected or failed`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "content_not_approved",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check campaign approval
    const campaign = parentContent.campaigns;
    if (campaign && campaign.status !== 'Active' && campaign.status !== 'Approved') {
      console.log(`[${correlationId}] BLOCKED: Campaign not approved`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "campaign_not_approved",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: influencer, error: influencerError } = await supabase
      .from("influencers")
      .select("id, name, handle, niche, gender, language, timezone, identity_pack_status, similarity_threshold, last_video_mode")
      .eq("id", parentContent.influencer_id)
      .single();

    if (influencerError || !influencer) {
      throw new Error("Influencer not found");
    }

    // Check daily cap
    if (!isTest && !forceGenerate) {
      const today = new Date().toISOString().split("T")[0];
      const { count: todayCount } = await supabase
        .from("video_jobs")
        .select("id", { count: "exact", head: true })
        .eq("influencer_id", influencer.id)
        .gte("created_at", `${today}T00:00:00.000Z`);

      if ((todayCount || 0) >= dailyCap) {
        console.log(`[${correlationId}] Daily cap reached (${todayCount}/${dailyCap})`);
        return new Response(
          JSON.stringify({
            success: false,
            correlation_id: correlationId,
            error: "daily_cap_reached",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const { data: persona } = await supabase
      .from("personas")
      .select("voice_style, personality, language")
      .eq("influencer_id", influencer.id)
      .single();

    const { data: voiceProfile } = await supabase
      .from("influencer_voice_profiles")
      .select("*")
      .eq("influencer_id", influencer.id)
      .eq("is_active", true)
      .single();

    // CRITICAL: Voice is REQUIRED for lip sync
    if (!voiceProfile?.voice_id || voiceProfile.voice_provider !== "elevenlabs") {
      console.log(`[${correlationId}] BLOCKED: No voice profile configured`);
      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          error: "no_voice_configured",
          message: "Cannot generate video: influencer has no voice profile. Configure voice first.",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==========================================================================
    // DETERMINE VIDEO MODE
    // ==========================================================================
    const { mode: videoMode, reason: modeReason } = determineVideoMode({
      executionMode: executionMode as 'narration_only' | 'talking_head_only' | 'mixed_auto',
      lastVideoMode: influencer.last_video_mode,
      identityPackStatus: influencer.identity_pack_status,
      similarityThreshold: influencer.similarity_threshold || 0.92,
      requiredSimilarity: talkingHeadSimilarityMin,
    });

    console.log(`[${correlationId}] Video mode: ${videoMode} (${modeReason})`);

    // Update last_video_mode for mixed_auto
    if (executionMode === 'mixed_auto') {
      await supabase
        .from("influencers")
        .update({ last_video_mode: videoMode })
        .eq("id", influencer.id);
    }

    const sourceImageUrl = parentContent.visual_asset_url;
    const language = parentContent.language || influencer.language || "pt-BR";
    const caption = parentContent.caption_v1 || parentContent.hook_a || parentContent.topic || "";

    // ==========================================================================
    // STEP 1: Build video script (roteiro falado)
    // REGRAS: primeira pessoa, max 220 chars, sem hashtags/CTA, linguagem natural
    // ==========================================================================
    const videoScript = buildVideoScript({
      caption,
      topic: parentContent.topic,
      language,
      personaName: influencer.name,
      personaVoiceStyle: persona?.voice_style,
      targetDurationSeconds: 7,
    });

    console.log(`[${correlationId}] Video script (${videoScript.length} chars): "${videoScript.substring(0, 80)}..."`);

    // ==========================================================================
    // STEP 2: Create VideoShort content record
    // ==========================================================================
    const today = new Date().toISOString().split("T")[0];
    const videoShortData = {
      influencer_id: influencer.id,
      campaign_id: parentContent.campaign_id,
      parent_content_id: contentItemId,
      type: "VideoShort" as const,
      status: "Approved" as const,
      topic: parentContent.topic,
      caption_v1: caption,
      hashtags: parentContent.hashtags,
      language,
      timezone: parentContent.timezone || influencer.timezone,
      day_key: today,
      video_status: "Generating",
      video_mode: videoMode,
      visual_asset_url: parentContent.visual_asset_url, // Thumbnail
      visual_status: "VisualGenerated",
      visual_provider: parentContent.visual_provider,
      source_type: "derived_from_content",
    };

    const { data: videoShortRecord, error: insertError } = await supabase
      .from("content_items")
      .insert(videoShortData)
      .select()
      .single();

    if (insertError || !videoShortRecord) {
      throw new Error(`Failed to create VideoShort record: ${insertError?.message}`);
    }

    const videoShortId = videoShortRecord.id;
    console.log(`[${correlationId}] Created VideoShort: ${videoShortId}`);

    // ==========================================================================
    // STEP 3: Generate Voice with ElevenLabs (FIRST - needed for lip sync)
    // ==========================================================================
    console.log(`[${correlationId}] Step 3: Generating voice with ElevenLabs from video script...`);
    
    const voiceResult = await generateVoiceWithElevenLabs(
      videoScript, // Usa o roteiro de vídeo (não a legenda crua)
      voiceProfile.voice_id, 
      language,
      supabase,
      influencer.id
    );
    
    let audioUrl: string | null = null;
    let voiceStatus = "None";

    if (voiceResult.success && voiceResult.audioUrl) {
      audioUrl = voiceResult.audioUrl;
      voiceStatus = "Ready";
      console.log(`[${correlationId}] Voice ready: ${audioUrl}`);
    } else {
      voiceStatus = "Failed";
      console.error(`[${correlationId}] Voice generation failed:`, voiceResult.error);
      
      // Without voice, we cannot do lip sync
      await supabase
        .from("content_items")
        .update({
          video_status: "Failed",
          video_error: `Voice generation failed: ${voiceResult.error}`,
          voice_status: "Failed",
        })
        .eq("id", videoShortId);

      return new Response(
        JSON.stringify({
          success: false,
          correlation_id: correlationId,
          video_short_id: videoShortId,
          error: "voice_generation_failed",
          message: voiceResult.error,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ==========================================================================
    // STEP 4: Generate Video with LIP SYNC (HeyGen ONLY - Runway paused)
    // ==========================================================================
    console.log(`[${correlationId}] Step 4: Generating video with HeyGen LIP SYNC...`);
    console.log(`[${correlationId}] Image: ${sourceImageUrl.substring(0, 80)}`);
    console.log(`[${correlationId}] Audio: ${audioUrl}`);

    let videoResult: { success: boolean; videoUrl: string | null; taskId: string | null; error: string | null };
    let videoProvider = "unknown";

    // HeyGen ONLY (Runway fallback is PAUSED for testing)
    if (HEYGEN_API_KEY) {
      console.log(`[${correlationId}] Using HeyGen Lip Sync (exclusive)...`);
      const heygenResult = await generateVideoWithHeyGenLipSync({
        inputImage: sourceImageUrl,
        inputAudio: audioUrl,
        aspectRatio: "9:16",
        apiKey: HEYGEN_API_KEY,
      });
      
      if (heygenResult.success && heygenResult.videoUrl) {
        videoResult = {
          success: true,
          videoUrl: heygenResult.videoUrl,
          taskId: heygenResult.videoId,
          error: null,
        };
        videoProvider = "heygen";
        console.log(`[${correlationId}] HeyGen succeeded!`);
      } else {
        // NO FALLBACK - Runway is paused
        console.log(`[${correlationId}] HeyGen failed: ${heygenResult.error} (Runway fallback PAUSED)`);
        videoResult = {
          success: false,
          videoUrl: null,
          taskId: heygenResult.videoId,
          error: heygenResult.error,
        };
        videoProvider = "heygen_failed";
      }
    } else {
      videoResult = {
        success: false,
        videoUrl: null,
        taskId: null,
        error: "HEYGEN_API_KEY not configured (Runway fallback is paused)",
      };
    }
    
    let finalVideoUrl: string | null = null;
    let rawVideoUrl: string | null = null;

    if (videoResult.success && videoResult.videoUrl) {
      // Upload to Supabase Storage
      const videoFileName = `reel_${videoShortId}_${Date.now()}.mp4`;
      const videoBlob = await (await fetch(videoResult.videoUrl)).blob();

      const { error: uploadError } = await supabase.storage
        .from("visual-assets")
        .upload(`videos/${videoFileName}`, videoBlob, {
          contentType: "video/mp4",
          upsert: true,
        });

      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage
          .from("visual-assets")
          .getPublicUrl(`videos/${videoFileName}`);
        
        rawVideoUrl = publicUrlData.publicUrl;
        finalVideoUrl = rawVideoUrl;
        console.log(`[${correlationId}] Video uploaded (${videoProvider}):`, rawVideoUrl);
      } else {
        console.error(`[${correlationId}] Video upload failed:`, uploadError.message);
      }
    } else {
      console.error(`[${correlationId}] Video generation failed:`, videoResult.error);
    }

    // ==========================================================================
    // STEP 5: Update VideoShort record with results
    // ==========================================================================
    const videoStatus = rawVideoUrl ? "Ready" : "Failed";

    const updateData: Record<string, any> = {
      video_status: videoStatus,
      video_error: videoResult.error,
      voice_status: voiceStatus,
      voice_audio_url: audioUrl,
      video_script_text: videoScript, // NOVO: salva o roteiro de vídeo
      status: videoStatus === "Ready" ? "Approved" : "Failed",
    };

    if (rawVideoUrl) {
      updateData.video_asset_url = rawVideoUrl;
      updateData.video_duration_seconds = 7; // Alinhado com targetDurationSeconds
    }

    await supabase
      .from("content_items")
      .update(updateData)
      .eq("id", videoShortId);

    // ==========================================================================
    // STEP 6: Create video_job record for tracking
    // ==========================================================================
    await supabase.from("video_jobs").insert({
      influencer_id: influencer.id,
      campaign_id: parentContent.campaign_id,
      content_id: videoShortId,
      provider: videoProvider,
      status: rawVideoUrl ? "Done" : "Failed",
      runway_task_id: videoResult.taskId,
      raw_video_url: rawVideoUrl,
      audio_url: audioUrl,
      final_video_url: finalVideoUrl,
      duration_seconds: 5,
      aspect_ratio: "9:16",
      audio_script_text: videoScript, // Roteiro usado para gerar o áudio
      error_message: videoResult.error,
      video_mode: videoMode,
    });

    // ==========================================================================
    // STEP 7: Log activity
    // ==========================================================================
    await supabase.from("activity_logs").insert({
      influencer_id: influencer.id,
      event_type: rawVideoUrl ? "ContentGenerated" : "Error",
      message: `[${correlationId}] VideoShort LIP SYNC (${videoProvider}): video=${!!rawVideoUrl}, voice=${voiceStatus}, mode=${videoMode}`,
      payload: {
        correlation_id: correlationId,
        video_short_id: videoShortId,
        parent_content_id: contentItemId,
        raw_video_url: rawVideoUrl,
        audio_url: audioUrl,
        voice_status: voiceStatus,
        video_mode: videoMode,
        mode_reason: modeReason,
        video_provider: videoProvider,
        task_id: videoResult.taskId,
        pipeline: "lip_sync",
      },
    });

    console.log(`[${correlationId}] LIP SYNC pipeline complete (${videoProvider})! VideoShort ${videoShortId}`);

    return new Response(
      JSON.stringify({
        success: !!rawVideoUrl,
        correlation_id: correlationId,
        video_short_id: videoShortId,
        parent_content_id: contentItemId,
        raw_video_url: rawVideoUrl,
        audio_url: audioUrl,
        final_video_url: finalVideoUrl,
        voice_status: voiceStatus,
        video_mode: videoMode,
        mode_reason: modeReason,
        video_script: videoScript, // Roteiro falado
        video_provider: videoProvider,
        task_id: videoResult.taskId,
        pipeline: "lip_sync",
        error: videoResult.error,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error(`[${correlationId}] Fatal error:`, error);
    const message = error instanceof Error ? error.message : "Unknown error";

    return new Response(
      JSON.stringify({ success: false, correlation_id: correlationId, error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
