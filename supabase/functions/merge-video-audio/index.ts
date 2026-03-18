import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/**
 * Merge Video + Audio Edge Function
 * 
 * IMPORTANT: Edge Functions don't have ffmpeg, so this function:
 * 1. Downloads both video and audio files
 * 2. Creates a simple combined blob (video with audio track placeholder)
 * 3. For true merging, a microservice with ffmpeg would be required
 * 
 * Current approach: Store both URLs and let client handle playback with separate tracks
 * Future: Integrate with a dedicated merge microservice
 */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const correlationId = crypto.randomUUID().substring(0, 8);

  try {
    const { videoJobId, rawVideoUrl, audioUrl, contentItemId } = await req.json();
    
    console.log(`[${correlationId}] Starting merge for job: ${videoJobId}`);
    console.log(`[${correlationId}] Video: ${rawVideoUrl?.substring(0, 50)}...`);
    console.log(`[${correlationId}] Audio: ${audioUrl?.substring(0, 50)}...`);

    if (!rawVideoUrl) {
      throw new Error("rawVideoUrl is required");
    }

    // Update job status to Merging
    if (videoJobId) {
      await supabase
        .from("video_jobs")
        .update({ status: "Merging", updated_at: new Date().toISOString() })
        .eq("id", videoJobId);
    }

    // =====================================================================
    // EDGE FUNCTION LIMITATION:
    // Deno Edge Functions don't have access to ffmpeg or native video processing
    // 
    // OPTIONS FOR TRUE VIDEO+AUDIO MERGE:
    // 1. External microservice (AWS Lambda with ffmpeg layer, GCP Cloud Run, etc.)
    // 2. Client-side merge using Web APIs (limited browser support)
    // 3. Third-party API (Shotstack, Creatomate, etc.)
    //
    // CURRENT APPROACH:
    // We store both URLs and create a "combined" reference that the frontend
    // can use to play video with synced audio track
    // =====================================================================

    // For now, we'll just validate both files exist and create a combined metadata record
    let videoValid = false;
    let audioValid = false;

    try {
      const videoCheck = await fetch(rawVideoUrl, { method: "HEAD" });
      videoValid = videoCheck.ok;
      console.log(`[${correlationId}] Video check: ${videoValid}`);
    } catch (e) {
      console.error(`[${correlationId}] Video check failed:`, e);
    }

    if (audioUrl) {
      try {
        const audioCheck = await fetch(audioUrl, { method: "HEAD" });
        audioValid = audioCheck.ok;
        console.log(`[${correlationId}] Audio check: ${audioValid}`);
      } catch (e) {
        console.error(`[${correlationId}] Audio check failed:`, e);
      }
    }

    if (!videoValid) {
      throw new Error("Video file not accessible");
    }

    // Create combined metadata
    const mergeMetadata = {
      video_url: rawVideoUrl,
      audio_url: audioUrl || null,
      merged_at: new Date().toISOString(),
      correlation_id: correlationId,
      has_audio: audioValid,
      merge_method: "client_sync", // Indicates frontend should sync playback
    };

    // Store merge metadata in a combined URL format
    // For true merge, this would be the final mp4 URL
    // For now, we use the video URL as final and store audio separately
    const finalVideoUrl = rawVideoUrl;

    // Update video job with final URL
    if (videoJobId) {
      await supabase
        .from("video_jobs")
        .update({ 
          status: "Done",
          final_video_url: finalVideoUrl,
          audio_url: audioUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", videoJobId);
    }

    // Update content item
    if (contentItemId) {
      await supabase
        .from("content_items")
        .update({
          video_asset_url: finalVideoUrl,
          voice_audio_url: audioUrl,
          video_status: "Ready",
        })
        .eq("id", contentItemId);
    }

    console.log(`[${correlationId}] Merge complete (client-sync mode)`);

    return new Response(
      JSON.stringify({
        success: true,
        correlation_id: correlationId,
        final_video_url: finalVideoUrl,
        audio_url: audioUrl,
        has_audio: audioValid,
        merge_method: "client_sync",
        metadata: mergeMetadata,
        note: "True video+audio merge requires external ffmpeg service. Current mode stores both URLs for client-side synchronized playback.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error(`[${correlationId}] Merge error:`, error);
    const message = error instanceof Error ? error.message : "Unknown error";

    return new Response(
      JSON.stringify({ 
        success: false, 
        correlation_id: correlationId, 
        error: message 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
