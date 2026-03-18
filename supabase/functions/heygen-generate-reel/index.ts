/**
 * HEYGEN GENERATE REEL
 * ====================
 * 
 * Endpoint principal para gerar Reels via HeyGen.
 * POST /heygen-generate-reel
 * 
 * Body: {
 *   influencer_id: string,
 *   image_url: string,
 *   audio_url?: string,         // Optional - will be generated if not provided
 *   script_text?: string,       // Text for TTS if no audio_url
 *   content_item_id?: string,
 *   mode?: "AUTO" | "TALKING_PHOTO" | "PHOTO_AVATAR_LOOK_MOTION" | "AVATAR_IV",
 *   priority?: "speed" | "quality",
 *   allow_fallback_voice?: boolean  // Admin-only override
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { generateReelWithSmartEngine } from "../_shared/heygen-smart-engine.ts";
import { HeyGenMode } from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface GenerateReelBody {
  influencer_id: string;
  image_url: string;
  audio_url?: string;
  script_text?: string;
  content_item_id?: string;
  mode?: HeyGenMode;
  priority?: "speed" | "quality";
  allow_fallback_voice?: boolean;
  use_expressive_motion?: boolean;
  resolution?: "720" | "1080";
  heygen_voice_id?: string;
  heygen_voice_speed?: number;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: GenerateReelBody = await req.json();

    if (!body.influencer_id) {
      return new Response(
        JSON.stringify({ success: false, error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!body.image_url) {
      return new Response(
        JSON.stringify({ success: false, error: "image_url is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // audio_url is now optional — if not provided, voice resolution + TTS will run
    if (!body.audio_url && !body.script_text && !body.content_item_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Either audio_url, script_text, or content_item_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const apiKey = Deno.env.get("HEYGEN_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "HEYGEN_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[heygen-generate-reel] Starting generation:", {
      influencerId: body.influencer_id,
      mode: body.mode || "AUTO",
      priority: body.priority || "quality",
      hasAudioUrl: !!body.audio_url,
      hasScriptText: !!body.script_text,
      hasContentItemId: !!body.content_item_id,
      allowFallbackVoice: body.allow_fallback_voice || false,
    });

    const result = await generateReelWithSmartEngine({
      influencerId: body.influencer_id,
      imageUrl: body.image_url,
      audioUrl: body.audio_url,
      scriptText: body.script_text,
      contentItemId: body.content_item_id,
      forceMode: body.mode,
      priority: body.priority,
      allowFallbackVoice: body.allow_fallback_voice,
      useExpressiveMotion: body.use_expressive_motion,
      resolution: body.resolution,
      heygenVoiceId: body.heygen_voice_id,
      heygenVoiceSpeed: body.heygen_voice_speed,
    });

    console.log("[heygen-generate-reel] Result:", {
      success: result.success,
      mode: result.mode,
      errorCode: result.errorCode,
      fallbackCount: result.fallbackCount,
      hasVideoUrl: !!result.videoUrl,
      voiceMode: result.voiceResolution?.mode,
      voiceId: result.voiceResolution?.voice_id,
    });

    const statusCode = result.success ? 200 : (result.errorCode === "VOICE_NOT_CONFIGURED" || result.errorCode === "NSFW_REJECTED" ? 422 : 500);

    return new Response(
      JSON.stringify(result),
      { 
        status: statusCode, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );

  } catch (error) {
    console.error("[heygen-generate-reel] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
