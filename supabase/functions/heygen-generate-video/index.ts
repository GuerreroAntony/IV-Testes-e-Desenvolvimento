import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface HeyGenRequest {
  imageUrl: string;          // Composite image URL (influencer + product + logo)
  audioUrl: string;          // ElevenLabs generated audio URL
  contentItemId?: string;    // Optional content item to update
  influencerId?: string;
  aspectRatio?: "16:9" | "9:16" | "1:1";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, audioUrl, contentItemId, influencerId, aspectRatio = "9:16" } = await req.json() as HeyGenRequest;

    const HEYGEN_API_KEY = Deno.env.get("HEYGEN_API_KEY");
    if (!HEYGEN_API_KEY) {
      console.error("HEYGEN_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "HeyGen API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!imageUrl || !audioUrl) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: imageUrl, audioUrl" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Starting HeyGen video generation - Image: ${imageUrl.substring(0, 50)}..., Audio: ${audioUrl.substring(0, 50)}...`);

    // Step 1: Upload image as talking photo asset
    console.log("Uploading image to HeyGen...");
    const uploadResponse = await fetch("https://api.heygen.com/v1/talking_photo", {
      method: "POST",
      headers: {
        "X-Api-Key": HEYGEN_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
      }),
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      console.error(`HeyGen upload error: ${uploadResponse.status} - ${errorText}`);
      return new Response(
        JSON.stringify({ error: `HeyGen upload error: ${uploadResponse.status}`, details: errorText }),
        { status: uploadResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const uploadData = await uploadResponse.json();
    const talkingPhotoId = uploadData.data?.talking_photo_id;

    if (!talkingPhotoId) {
      console.error("No talking_photo_id returned from HeyGen:", uploadData);
      return new Response(
        JSON.stringify({ error: "Failed to get talking_photo_id from HeyGen", details: uploadData }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Talking photo created: ${talkingPhotoId}`);

    // Step 2: Generate video with the talking photo and audio
    console.log("Generating video with lip sync...");
    const generateResponse = await fetch("https://api.heygen.com/v2/video/generate", {
      method: "POST",
      headers: {
        "X-Api-Key": HEYGEN_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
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
          },
        ],
        dimension: {
          width: aspectRatio === "9:16" ? 1080 : aspectRatio === "1:1" ? 1080 : 1920,
          height: aspectRatio === "9:16" ? 1920 : aspectRatio === "1:1" ? 1080 : 1080,
        },
      }),
    });

    if (!generateResponse.ok) {
      const errorText = await generateResponse.text();
      console.error(`HeyGen generate error: ${generateResponse.status} - ${errorText}`);
      return new Response(
        JSON.stringify({ error: `HeyGen generate error: ${generateResponse.status}`, details: errorText }),
        { status: generateResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const generateData = await generateResponse.json();
    const videoId = generateData.data?.video_id;

    if (!videoId) {
      console.error("No video_id returned from HeyGen:", generateData);
      return new Response(
        JSON.stringify({ error: "Failed to get video_id from HeyGen", details: generateData }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Video generation started: ${videoId}`);

    // If we have a content item, update its status
    if (contentItemId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      await supabase
        .from("content_items")
        .update({
          video_status: "processing",
          video_error: null,
        })
        .eq("id", contentItemId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        videoId,
        talkingPhotoId,
        status: "processing",
        message: "Video generation started. Use the video ID to check status.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("HeyGen video generation error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
