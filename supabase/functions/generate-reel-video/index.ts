import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  buildCompactVideoPrompt,
  generateVideoWithLipSync,
  generateVideoWithImageToVideo,
  RUNWAY_CONFIG 
} from "../_shared/runway-utils.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RUNWAY_API_KEY = Deno.env.get("RUNWAY_API_KEY");
const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");

// =============================================================================
// GENERATE VOICE WITH ELEVENLABS
// =============================================================================
async function generateVoiceWithElevenLabs(
  text: string,
  voiceId: string,
  supabase: any,
  influencerId: string
): Promise<{ success: boolean; audioUrl: string | null; error: string | null }> {
  if (!ELEVENLABS_API_KEY) {
    return { success: false, audioUrl: null, error: "ELEVENLABS_API_KEY not configured" };
  }

  try {
    console.log("[ElevenLabs] Generating voice for:", text.substring(0, 50));
    
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.65,
          similarity_boost: 0.80,
          style: 0.35,
          use_speaker_boost: true,
          speed: 1.0,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[ElevenLabs] TTS failed:", response.status, errorText);
      return { success: false, audioUrl: null, error: `ElevenLabs API error: ${response.status}` };
    }

    const audioBuffer = await response.arrayBuffer();
    console.log("[ElevenLabs] Audio generated, size:", audioBuffer.byteLength, "bytes");

    // Upload to storage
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
      return { success: false, audioUrl: null, error: `Audio upload failed: ${audioUploadError.message}` };
    }

    const { data: audioPublicUrl } = supabase.storage
      .from("visual-assets")
      .getPublicUrl(`audio/${audioFileName}`);
    
    console.log("[ElevenLabs] Audio uploaded:", audioPublicUrl.publicUrl);
    return { success: true, audioUrl: audioPublicUrl.publicUrl, error: null };

  } catch (error) {
    console.error("[ElevenLabs] Exception:", error);
    return { 
      success: false, 
      audioUrl: null,
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

// =============================================================================
// BUILD AUDIO SCRIPT
// =============================================================================
function buildAudioScript(caption: string, targetDuration: number = 7): string {
  let script = caption
    .replace(/#\w+/g, "")
    .replace(/@\w+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F600}-\u{1F64F}]/gu, "")
    .replace(/[\u{1F300}-\u{1F5FF}]/gu, "")
    .replace(/[\u{1F680}-\u{1F6FF}]/gu, "")
    .replace(/[\u{2600}-\u{26FF}]/gu, "")
    .replace(/[\u{2700}-\u{27BF}]/gu, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const maxChars = targetDuration * 13;
  
  if (script.length > maxChars) {
    const sentences = script.split(/(?<=[.!?])\s+/);
    script = "";
    for (const sentence of sentences) {
      if ((script + " " + sentence.trim()).trim().length <= maxChars) {
        script = (script + " " + sentence.trim()).trim();
      } else break;
    }
    if (script.length < 20 && sentences.length > 0) {
      script = sentences[0].trim().substring(0, maxChars);
    }
  }

  script = script.trim();
  if (script && !script.match(/[.!?…]$/)) script += ".";
  if (script.length < 15) script = "Vem ver esse conteúdo que preparei pra você.";
  
  return script;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { contentItemId, influencerId } = await req.json();
    
    console.log("[GenerateReelVideo] Starting LIP SYNC pipeline for content:", contentItemId);

    // Get content item
    const { data: content, error: contentError } = await supabase
      .from("content_items")
      .select("*")
      .eq("id", contentItemId)
      .single();

    if (contentError || !content) {
      throw new Error("Content item not found");
    }

    if (content.format !== "ReelVideo") {
      throw new Error("Content is not a ReelVideo format");
    }

    // Get influencer
    const { data: influencer } = await supabase
      .from("influencers")
      .select("id, name, niche, gender, language")
      .eq("id", content.influencer_id)
      .single();

    // CRITICAL: Use visual_asset_url from content, NOT profile photo or anchor
    const contentImageUrl = content.visual_asset_url;
    
    if (!contentImageUrl) {
      console.log("[GenerateReelVideo] BLOCKED: No visual_asset_url in content");
      await supabase
        .from("content_items")
        .update({
          video_status: "Failed",
          video_error: "No content image (visual_asset_url). Generate image first.",
        })
        .eq("id", contentItemId);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "No content image - cannot generate video without visual_asset_url"
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get voice profile for lip sync
    const { data: voiceProfile } = await supabase
      .from("influencer_voice_profiles")
      .select("voice_id, voice_provider")
      .eq("influencer_id", content.influencer_id)
      .eq("is_active", true)
      .single();

    // Update video status to generating
    await supabase
      .from("content_items")
      .update({ video_status: "Generating" })
      .eq("id", contentItemId);

    // Build audio script from content
    const caption = content.caption_v1 || content.hook_a || content.topic || "";
    const audioScript = buildAudioScript(caption, 7);
    console.log("[GenerateReelVideo] Audio script:", audioScript);

    let videoUrl: string | null = null;
    let audioUrl: string | null = null;
    let generationMethod = "none";
    let generationError: string | null = null;

    // ==========================================================================
    // NEW PIPELINE: Voice FIRST, then Lip Sync
    // ==========================================================================
    
    // STEP 1: Generate voice with ElevenLabs (required for lip sync)
    if (voiceProfile?.voice_id && voiceProfile.voice_provider === "elevenlabs") {
      console.log("[GenerateReelVideo] Step 1: Generating voice...");
      
      const voiceResult = await generateVoiceWithElevenLabs(
        audioScript,
        voiceProfile.voice_id,
        supabase,
        content.influencer_id
      );

      if (voiceResult.success && voiceResult.audioUrl) {
        audioUrl = voiceResult.audioUrl;
        console.log("[GenerateReelVideo] Voice ready:", audioUrl);

        // STEP 2: Generate video with Runway LIP SYNC
        console.log("[GenerateReelVideo] Step 2: Generating video with LIP SYNC...");
        
        const lipSyncResult = await generateVideoWithLipSync({
          inputImage: contentImageUrl,
          inputAudio: audioUrl,
          duration: 5,
          apiKey: RUNWAY_API_KEY || "",
        });

        if (lipSyncResult.success && lipSyncResult.videoUrl) {
          videoUrl = lipSyncResult.videoUrl;
          generationMethod = "runway_lipsync";
          console.log("[GenerateReelVideo] LIP SYNC succeeded!");
        } else {
          generationError = lipSyncResult.error || "Lip sync failed";
          console.log("[GenerateReelVideo] LIP SYNC failed:", generationError);
        }
      } else {
        generationError = voiceResult.error || "Voice generation failed";
        console.log("[GenerateReelVideo] Voice failed:", generationError);
      }
    } else {
      console.log("[GenerateReelVideo] No voice profile - falling back to image_to_video (narration mode)");
      
      // Fallback: image_to_video for content without voice
      const videoMode = "narration";
      const videoPrompt = buildCompactVideoPrompt({
        influencerName: influencer?.name || "Influencer",
        gender: influencer?.gender?.toLowerCase() || "female",
        niche: influencer?.niche || "Lifestyle",
        caption: audioScript,
        videoMode,
      });

      const imageToVideoResult = await generateVideoWithImageToVideo({
        promptImage: contentImageUrl,
        promptText: videoPrompt,
        duration: 5,
        apiKey: RUNWAY_API_KEY || "",
      });

      if (imageToVideoResult.success && imageToVideoResult.videoUrl) {
        videoUrl = imageToVideoResult.videoUrl;
        generationMethod = "runway_image_to_video";
        console.log("[GenerateReelVideo] Image-to-video succeeded!");
      } else {
        generationError = imageToVideoResult.error || "Image-to-video failed";
        console.log("[GenerateReelVideo] Image-to-video failed:", generationError);
      }
    }

    // If no video was generated, mark as failed
    if (!videoUrl) {
      console.log("[GenerateReelVideo] No video generated, marking as Failed");
      
      await supabase
        .from("content_items")
        .update({
          video_status: "Failed",
          video_error: generationError || "Video generation failed",
          voice_audio_url: audioUrl,
        })
        .eq("id", contentItemId);

      await supabase.from("activity_logs").insert({
        influencer_id: content.influencer_id,
        event_type: "AutomationBlocked" as const,
        message: "[Reel] Video generation failed",
        payload: { content_id: contentItemId, error: generationError },
      });

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: generationError,
          audio_url: audioUrl,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Upload video to storage
    const videoFileName = `reel_${contentItemId}_${Date.now()}.mp4`;
    
    try {
      const storageResponse = await fetch(videoUrl);
      const videoBlob = await storageResponse.blob();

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

        videoUrl = publicUrlData.publicUrl;
        console.log("[GenerateReelVideo] Video uploaded to storage:", videoUrl);
      }
    } catch (uploadError) {
      console.log("[GenerateReelVideo] Upload to storage failed, using original URL:", uploadError);
    }

    // Update content item with video URL
    await supabase
      .from("content_items")
      .update({
        video_asset_url: videoUrl,
        video_status: "Generated",
        video_duration_seconds: 5,
        video_error: null,
        voice_audio_url: audioUrl,
        voice_status: audioUrl ? "Ready" : null,
      })
      .eq("id", contentItemId);

    // Log success
    await supabase.from("activity_logs").insert({
      influencer_id: content.influencer_id,
      event_type: "VisualGenerated" as const,
      message: `[Reel] Video generated via ${generationMethod}`,
      payload: {
        content_id: contentItemId,
        video_url: videoUrl,
        audio_url: audioUrl,
        duration: 5,
        method: generationMethod,
        pipeline: "lip_sync",
      },
    });

    console.log("[GenerateReelVideo] LIP SYNC pipeline complete!");

    return new Response(
      JSON.stringify({ 
        success: true, 
        video_url: videoUrl,
        audio_url: audioUrl,
        duration: 5,
        method: generationMethod,
        pipeline: "lip_sync"
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("[GenerateReelVideo] Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";

    try {
      const { contentItemId } = await req.clone().json();
      if (contentItemId) {
        await supabase
          .from("content_items")
          .update({
            video_status: "Failed",
            video_error: message,
          })
          .eq("id", contentItemId);
      }
    } catch (e) {
      console.error("[GenerateReelVideo] Failed to update error status:", e);
    }

    return new Response(
      JSON.stringify({ success: false, error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
