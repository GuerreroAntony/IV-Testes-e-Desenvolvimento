import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId } = await req.json();

    if (!influencerId) {
      return new Response(
        JSON.stringify({ error: "Missing influencerId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const TIKTOK_CLIENT_KEY = Deno.env.get("TIKTOK_CLIENT_KEY");
    const TIKTOK_REDIRECT_URI = Deno.env.get("TIKTOK_REDIRECT_URI");

    if (!TIKTOK_CLIENT_KEY || !TIKTOK_REDIRECT_URI) {
      console.error("Missing TikTok OAuth configuration");
      return new Response(
        JSON.stringify({ error: "TikTok OAuth not configured. Please add TIKTOK_CLIENT_KEY and TIKTOK_REDIRECT_URI secrets." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate state parameter for CSRF protection
    const state = `${influencerId}:${crypto.randomUUID()}`;

    // TikTok OAuth scopes
    const scopes = [
      "user.info.basic",
      "video.upload",
      "video.publish",
      "video.list",
    ].join(",");

    // Build TikTok OAuth URL
    const authUrl = `https://www.tiktok.com/v2/auth/authorize/?` +
      `client_key=${TIKTOK_CLIENT_KEY}` +
      `&redirect_uri=${encodeURIComponent(TIKTOK_REDIRECT_URI)}` +
      `&scope=${encodeURIComponent(scopes)}` +
      `&state=${encodeURIComponent(state)}` +
      `&response_type=code`;

    console.log("[TikTok OAuth] Generated OAuth URL for influencer:", influencerId);

    return new Response(
      JSON.stringify({ authUrl, state }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("[TikTok OAuth] Start error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
