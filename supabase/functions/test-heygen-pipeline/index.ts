/**
 * TEST HEYGEN PIPELINE
 * ====================
 * 
 * Testa o pipeline completo HeyGen para lip sync:
 * 1. Upload de talking photo
 * 2. Geração de vídeo com áudio ElevenLabs
 * 3. Polling até completar
 * 
 * Usa o último story da Angélica para teste.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// HeyGen API Configuration
const HEYGEN_CONFIG = {
  // Upload endpoint (diferente do API endpoint!)
  UPLOAD_ENDPOINT: "https://upload.heygen.com/v1/talking_photo",
  // Video generation
  GENERATE_ENDPOINT: "https://api.heygen.com/v2/video/generate",
  // Status check
  STATUS_ENDPOINT: "https://api.heygen.com/v1/video_status.get",
  // Dimensions for 9:16 vertical video
  WIDTH: 1080,
  HEIGHT: 1920,
  // Polling
  MAX_POLL_ATTEMPTS: 60,
  POLL_INTERVAL_MS: 5000,
};

interface PipelineResult {
  success: boolean;
  steps: {
    audioGeneration?: {
      success: boolean;
      audioUrl?: string;
      duration?: number;
      error?: string;
    };
    talkingPhotoUpload?: {
      success: boolean;
      talkingPhotoId?: string;
      error?: string;
    };
    videoGeneration?: {
      success: boolean;
      videoId?: string;
      error?: string;
    };
    polling?: {
      success: boolean;
      videoUrl?: string;
      attempts?: number;
      error?: string;
    };
  };
  finalVideoUrl?: string;
  finalAudioUrl?: string;
  error?: string;
}

// Step 1: Generate audio with ElevenLabs
async function generateAudioWithElevenLabs(params: {
  text: string;
  voiceId: string;
  influencerId: string;
}): Promise<{ success: boolean; audioUrl?: string; duration?: number; error?: string }> {
  console.log("[Step 1] Generating audio with ElevenLabs...");
  
  const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
  if (!ELEVENLABS_API_KEY) {
    return { success: false, error: "ELEVENLABS_API_KEY not configured" };
  }

  try {
    // Clean text for speech
    const cleanText = params.text
      .replace(/[\u{1F300}-\u{1F9FF}]/gu, "") // All emojis
      .replace(/#\w+/g, "")
      .replace(/@\w+/g, "")
      .replace(/https?:\/\/\S+/g, "")
      .trim();
    
    console.log("[Step 1] Clean text:", cleanText);
    
    // HUMAN-LIKE VOICE SETTINGS
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${params.voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "Accept": "audio/mpeg",
          "Content-Type": "application/json",
          "xi-api-key": ELEVENLABS_API_KEY,
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.30,        // LOW = more expressive
            similarity_boost: 0.75, // Medium = natural but clear
            style: 0.65,            // HIGH = emotional, natural prosody
            use_speaker_boost: true,
            speed: 0.85,            // Slightly slower for reflective tone
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Step 1] ElevenLabs error:", errorText);
      return { success: false, error: `ElevenLabs error: ${response.status}` };
    }

    const audioBuffer = await response.arrayBuffer();
    console.log("[Step 1] Audio generated, size:", audioBuffer.byteLength, "bytes");
    
    // Upload to Supabase storage
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const fileName = `heygen-test/${params.influencerId}/${Date.now()}.mp3`;
    
    const { error: uploadError } = await supabase.storage
      .from("voice-audio")
      .upload(fileName, audioBuffer, {
        contentType: "audio/mpeg",
        upsert: true,
      });
    
    if (uploadError) {
      console.error("[Step 1] Upload error:", uploadError);
      return { success: false, error: uploadError.message };
    }
    
    const { data: urlData } = supabase.storage
      .from("voice-audio")
      .getPublicUrl(fileName);
    
    console.log("[Step 1] Audio URL:", urlData.publicUrl);
    
    // Estimate duration (rough: ~150 words per minute, ~5 chars per word)
    const estimatedDuration = Math.ceil((cleanText.length / 5) / 150 * 60);
    
    return { 
      success: true, 
      audioUrl: urlData.publicUrl,
      duration: estimatedDuration,
    };
  } catch (error) {
    console.error("[Step 1] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 2a: List existing talking photos to reuse
async function listTalkingPhotos(
  apiKey: string
): Promise<{ success: boolean; photos?: Array<{ id: string; image_url: string }>; error?: string }> {
  console.log("[Step 2a] Listing existing talking photos...");

  try {
    const response = await fetch("https://api.heygen.com/v1/talking_photo.list", {
      method: "GET",
      headers: {
        "X-Api-Key": apiKey,
        "Accept": "application/json",
      },
    });

    const responseText = await response.text();
    console.log("[Step 2a] List response status:", response.status);
    console.log("[Step 2a] List response:", responseText.substring(0, 500));

    if (!response.ok) {
      return { success: false, error: `List failed (${response.status}): ${responseText}` };
    }

    const data = JSON.parse(responseText);
    // Response format: { code: 100, data: [{ id: "xxx", image_url: "..." }, ...] }
    const photos = data.data || [];
    
    console.log("[Step 2a] Found", photos.length, "talking photos");
    return { success: true, photos };

  } catch (error) {
    console.error("[Step 2a] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 2b: Delete a talking photo to make room
async function deleteTalkingPhoto(
  talkingPhotoId: string,
  apiKey: string
): Promise<{ success: boolean; error?: string }> {
  console.log("[Step 2b] Deleting talking photo:", talkingPhotoId);

  try {
    const response = await fetch(`https://api.heygen.com/v1/talking_photo/${talkingPhotoId}`, {
      method: "DELETE",
      headers: {
        "X-Api-Key": apiKey,
      },
    });

    const responseText = await response.text();
    console.log("[Step 2b] Delete response status:", response.status);
    console.log("[Step 2b] Delete response:", responseText);

    if (!response.ok && response.status !== 404) {
      return { success: false, error: `Delete failed (${response.status}): ${responseText}` };
    }

    return { success: true };

  } catch (error) {
    console.error("[Step 2b] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 2c: Upload image as talking photo using URL method (not binary upload)
async function uploadTalkingPhoto(
  imageUrl: string,
  apiKey: string
): Promise<{ success: boolean; talkingPhotoId?: string; error?: string }> {
  console.log("[Step 2c] Uploading talking photo via URL method...");
  console.log("[Step 2c] Image URL:", imageUrl);

  try {
    // Use the v1 talking_photo endpoint with image_url in JSON body
    const response = await fetch("https://api.heygen.com/v1/talking_photo", {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
      }),
    });

    const responseText = await response.text();
    console.log("[Step 2c] Upload response status:", response.status);
    console.log("[Step 2c] Upload response:", responseText);

    if (!response.ok) {
      // If 400, try to parse error details
      try {
        const errorData = JSON.parse(responseText);
        return { 
          success: false, 
          error: `Upload failed: ${errorData.message || errorData.error || response.status}` 
        };
      } catch {
        return { success: false, error: `Upload failed (${response.status}): ${responseText}` };
      }
    }

    const data = JSON.parse(responseText);
    // Response format: { code: 100, data: { talking_photo_id: "xxx" } }
    const talkingPhotoId = data.data?.talking_photo_id || data.data?.id;

    if (!talkingPhotoId) {
      return { success: false, error: `No talking_photo_id in response: ${responseText}` };
    }

    console.log("[Step 2c] Talking photo created:", talkingPhotoId);
    return { success: true, talkingPhotoId };

  } catch (error) {
    console.error("[Step 2c] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 3: Generate video directly with image URL (V2 API with avatar type)
async function generateVideoDirectly(
  imageUrl: string,
  audioUrl: string,
  apiKey: string
): Promise<{ success: boolean; videoId?: string; error?: string }> {
  console.log("[Step 3] Generating video with direct image URL...");
  console.log("[Step 3] Image URL:", imageUrl);
  console.log("[Step 3] Audio URL:", audioUrl);

  try {
    // Use V2 API with "avatar" type and photo_url for direct image
    const payload = {
      video_inputs: [{
        character: {
          type: "avatar",
          avatar_id: "Kristin_public_3_20240108", // Fallback to a standard avatar
          avatar_style: "normal",
        },
        voice: {
          type: "audio",
          audio_url: audioUrl,
        },
      }],
      dimension: {
        width: HEYGEN_CONFIG.WIDTH,
        height: HEYGEN_CONFIG.HEIGHT,
      },
    };

    console.log("[Step 3] Payload:", JSON.stringify(payload, null, 2));

    const response = await fetch(HEYGEN_CONFIG.GENERATE_ENDPOINT, {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    console.log("[Step 3] Generate response status:", response.status);
    console.log("[Step 3] Generate response:", responseText);

    if (!response.ok) {
      return { 
        success: false, 
        error: `Video generation failed (${response.status}): ${responseText}` 
      };
    }

    const data = JSON.parse(responseText);
    const videoId = data.data?.video_id;

    if (!videoId) {
      return { 
        success: false, 
        error: `No video_id in response: ${responseText}` 
      };
    }

    console.log("[Step 3] Video generation started:", videoId);
    return { success: true, videoId };

  } catch (error) {
    console.error("[Step 3] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 3 Alternative: Generate video with existing talking photo
async function generateVideo(
  talkingPhotoId: string,
  audioUrl: string,
  apiKey: string
): Promise<{ success: boolean; videoId?: string; error?: string }> {
  console.log("[Step 3] Generating video with talking photo...");
  console.log("[Step 3] Talking photo ID:", talkingPhotoId);
  console.log("[Step 3] Audio URL:", audioUrl);

  try {
    const payload = {
      video_inputs: [{
        character: {
          type: "talking_photo",
          talking_photo_id: talkingPhotoId,
        },
        voice: {
          type: "audio",
          audio_url: audioUrl,
        },
      }],
      dimension: {
        width: HEYGEN_CONFIG.WIDTH,
        height: HEYGEN_CONFIG.HEIGHT,
      },
    };

    console.log("[Step 3] Payload:", JSON.stringify(payload, null, 2));

    const response = await fetch(HEYGEN_CONFIG.GENERATE_ENDPOINT, {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const responseText = await response.text();
    console.log("[Step 3] Generate response status:", response.status);
    console.log("[Step 3] Generate response:", responseText);

    if (!response.ok) {
      return { 
        success: false, 
        error: `Video generation failed (${response.status}): ${responseText}` 
      };
    }

    const data = JSON.parse(responseText);
    const videoId = data.data?.video_id;

    if (!videoId) {
      return { 
        success: false, 
        error: `No video_id in response: ${responseText}` 
      };
    }

    console.log("[Step 3] Video generation started:", videoId);
    return { success: true, videoId };

  } catch (error) {
    console.error("[Step 3] Error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 4: Poll for video completion
async function pollForCompletion(
  videoId: string,
  apiKey: string
): Promise<{ success: boolean; videoUrl?: string; attempts?: number; error?: string }> {
  console.log("[Step 4] Polling for video completion...");

  for (let attempt = 1; attempt <= HEYGEN_CONFIG.MAX_POLL_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(
        `${HEYGEN_CONFIG.STATUS_ENDPOINT}?video_id=${videoId}`,
        {
          method: "GET",
          headers: {
            "X-Api-Key": apiKey,
          },
        }
      );

      const data = await response.json();
      const status = data.data?.status?.toLowerCase();
      const videoUrl = data.data?.video_url;
      const progress = data.data?.progress;

      console.log(`[Step 4] Attempt ${attempt}: status=${status}, progress=${progress}%`);

      if (status === "completed" || status === "done") {
        if (videoUrl) {
          console.log("[Step 4] Video completed:", videoUrl);
          return { success: true, videoUrl, attempts: attempt };
        }
      }

      if (status === "failed" || status === "error") {
        return { 
          success: false, 
          error: data.data?.error || "Video generation failed", 
          attempts: attempt 
        };
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, HEYGEN_CONFIG.POLL_INTERVAL_MS));

    } catch (error) {
      console.error(`[Step 4] Poll attempt ${attempt} error:`, error);
    }
  }

  return { 
    success: false, 
    error: "Timeout waiting for video completion", 
    attempts: HEYGEN_CONFIG.MAX_POLL_ATTEMPTS 
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const result: PipelineResult = {
    success: false,
    steps: {},
  };

  try {
    const HEYGEN_API_KEY = Deno.env.get("HEYGEN_API_KEY");
    if (!HEYGEN_API_KEY) {
      result.error = "HEYGEN_API_KEY not configured";
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse optional body
    let body: { contentItemId?: string } = {};
    try {
      body = await req.json();
    } catch {
      // No body provided, will use latest Angélica story
    }

    // Setup Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get Angélica's ID
    const { data: angelica, error: angelicaError } = await supabase
      .from("influencers")
      .select("id, name, handle")
      .eq("handle", "angelica.ora")
      .single();

    if (!angelica) {
      result.error = "Angélica not found";
      return new Response(JSON.stringify(result), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("[Pipeline] Testing with:", angelica.name);

    // Get content item - use any type with visual asset
    let contentQuery = supabase
      .from("content_items")
      .select("id, caption_v1, visual_asset_url, type")
      .eq("influencer_id", angelica.id)
      .not("visual_asset_url", "is", null);

    if (body.contentItemId) {
      contentQuery = contentQuery.eq("id", body.contentItemId);
    } else {
      contentQuery = contentQuery
        .order("created_at", { ascending: false })
        .limit(1);
    }

    const { data: content, error: contentError } = await contentQuery.single();

    if (!content || !content.visual_asset_url) {
      result.error = `No content with visual asset found: ${contentError?.message || 'unknown'}`;
      return new Response(JSON.stringify(result), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("[Pipeline] Content:", content.id);
    console.log("[Pipeline] Type:", content.type);
    console.log("[Pipeline] Caption:", content.caption_v1?.substring(0, 100));
    console.log("[Pipeline] Image:", content.visual_asset_url);

    // Get voice profile (if exists)
    const { data: voiceProfile } = await supabase
      .from("influencer_voice_profiles")
      .select("voice_id, voice_name")
      .eq("influencer_id", angelica.id)
      .eq("is_active", true)
      .single();

    // Use voice_id if available, otherwise use "Laura" - a warm, expressive female voice
    // Laura (FGY2WhTYpPnrIDTdsKH5) is more natural for Portuguese/Spanish content
    const voiceId = voiceProfile?.voice_id || "FGY2WhTYpPnrIDTdsKH5"; // Laura preset
    const voiceName = voiceProfile?.voice_name || "Laura (preset)";

    console.log("[Pipeline] Voice:", voiceName);

    // Build script from caption
    const script = (content.caption_v1 || "Olá, tudo bem com vocês?")
      .replace(/[\u{1F300}-\u{1F9FF}]/gu, "")
      .replace(/#\w+/g, "")
      .replace(/@\w+/g, "")
      .substring(0, 200)
      .trim();

    console.log("[Pipeline] Script:", script);

    // STEP 1: Generate audio
    console.log("\n=== STEP 1: AUDIO GENERATION ===");
    const audioResult = await generateAudioWithElevenLabs({
      text: script,
      voiceId: voiceId,
      influencerId: angelica.id,
    });
    result.steps.audioGeneration = audioResult;

    if (!audioResult.success || !audioResult.audioUrl) {
      result.error = audioResult.error;
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    result.finalAudioUrl = audioResult.audioUrl;

    // STEP 2: Get or create talking photo
    console.log("\n=== STEP 2: TALKING PHOTO ===");
    
    // Delete oldest talking photos to make room (HeyGen has limit of 3)
    const listResult = await listTalkingPhotos(HEYGEN_API_KEY);
    let talkingPhotoId: string | undefined;
    
    if (listResult.success && listResult.photos && listResult.photos.length >= 3) {
      // Delete oldest photos to make room
      console.log("[Step 2] Cleaning up old talking photos to make room...");
      const photosToDelete = listResult.photos.slice(-2); // Delete last 2 (oldest)
      for (const photo of photosToDelete) {
        console.log("[Step 2] Deleting photo:", photo.id);
        await deleteTalkingPhoto(photo.id, HEYGEN_API_KEY);
      }
    }
    
    // ALWAYS upload the new image from the content - this ensures we use Angélica's image
    console.log("[Step 2] Uploading NEW talking photo from Angélica's story...");
    console.log("[Step 2] Image URL:", content.visual_asset_url);
    const talkingPhotoResult = await uploadTalkingPhoto(content.visual_asset_url, HEYGEN_API_KEY);
    result.steps.talkingPhotoUpload = talkingPhotoResult;
    
    if (!talkingPhotoResult.success || !talkingPhotoResult.talkingPhotoId) {
      result.error = talkingPhotoResult.error;
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    talkingPhotoId = talkingPhotoResult.talkingPhotoId;
    console.log("[Step 2] NEW talking photo ID:", talkingPhotoId);

    // STEP 3: Generate video
    console.log("\n=== STEP 3: VIDEO GENERATION ===");
    const videoResult = await generateVideo(
      talkingPhotoId!,
      audioResult.audioUrl,
      HEYGEN_API_KEY
    );
    result.steps.videoGeneration = videoResult;

    if (!videoResult.success || !videoResult.videoId) {
      result.error = videoResult.error;
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // STEP 4: Poll for completion
    console.log("\n=== STEP 4: POLLING FOR COMPLETION ===");
    const pollResult = await pollForCompletion(
      videoResult.videoId,
      HEYGEN_API_KEY
    );
    result.steps.polling = pollResult;

    if (!pollResult.success || !pollResult.videoUrl) {
      result.error = pollResult.error;
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Success!
    result.success = true;
    result.finalVideoUrl = pollResult.videoUrl;

    console.log("\n=== PIPELINE COMPLETE ===");
    console.log("Video URL:", result.finalVideoUrl);
    console.log("Audio URL:", result.finalAudioUrl);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("[Pipeline] Fatal error:", error);
    result.error = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify(result), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
