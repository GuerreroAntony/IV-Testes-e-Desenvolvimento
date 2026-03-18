import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { videoId, contentItemId } = await req.json();

    const HEYGEN_API_KEY = Deno.env.get("HEYGEN_API_KEY");
    if (!HEYGEN_API_KEY) {
      return new Response(
        JSON.stringify({ error: "HeyGen API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!videoId) {
      return new Response(
        JSON.stringify({ error: "Missing required field: videoId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Checking HeyGen video status: ${videoId}`);

    const response = await fetch(`https://api.heygen.com/v1/video_status.get?video_id=${videoId}`, {
      method: "GET",
      headers: {
        "X-Api-Key": HEYGEN_API_KEY,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`HeyGen status error: ${response.status} - ${errorText}`);
      return new Response(
        JSON.stringify({ error: `HeyGen status error: ${response.status}`, details: errorText }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const statusData = await response.json();
    const status = statusData.data?.status;
    const videoUrl = statusData.data?.video_url;

    console.log(`Video ${videoId} status: ${status}`);

    // If completed and we have a content item, update it
    if (status === "completed" && videoUrl && contentItemId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      // Download the video and upload to our storage
      const videoResponse = await fetch(videoUrl);
      const videoBuffer = await videoResponse.arrayBuffer();

      const fileName = `heygen/${contentItemId}/${Date.now()}.mp4`;
      
      const { error: uploadError } = await supabase.storage
        .from("video-shorts")
        .upload(fileName, videoBuffer, {
          contentType: "video/mp4",
          upsert: true,
        });

      if (uploadError) {
        console.error("Storage upload error:", uploadError);
      } else {
        const { data: publicUrlData } = supabase.storage
          .from("video-shorts")
          .getPublicUrl(fileName);

        await supabase
          .from("content_items")
          .update({
            video_status: "completed",
            video_asset_url: publicUrlData.publicUrl,
            video_error: null,
          })
          .eq("id", contentItemId);

        console.log(`Video saved to storage: ${publicUrlData.publicUrl}`);
      }
    } else if (status === "failed" && contentItemId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      await supabase
        .from("content_items")
        .update({
          video_status: "failed",
          video_error: statusData.data?.error || "HeyGen video generation failed",
        })
        .eq("id", contentItemId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        videoId,
        status,
        videoUrl: status === "completed" ? videoUrl : null,
        progress: statusData.data?.progress,
        error: statusData.data?.error,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("HeyGen status check error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
