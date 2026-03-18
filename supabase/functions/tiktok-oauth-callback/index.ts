import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function logConnectionEvent(
  supabase: any,
  influencerId: string | null,
  message: string,
  payload: Record<string, any>,
  isError: boolean = false
) {
  try {
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: isError ? "AutomationBlocked" : "Published",
      message: `[TikTok OAuth] ${message}`,
      payload: { ...payload, timestamp: new Date().toISOString() },
    });
  } catch (e) {
    console.error("[logConnectionEvent] Failed to log:", e);
  }
}

serve(async (req) => {
  const url = new URL(req.url);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Handle POST from frontend
    if (req.method === "POST") {
      const body = await req.json();
      const { code, state } = body;

      if (!code || !state) {
        return new Response(
          JSON.stringify({ success: false, error: "Missing code or state" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const result = await processOAuthCallback(supabase, code, state);
      return new Response(
        JSON.stringify(result),
        { status: result.success ? 200 : 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle GET redirect from TikTok
    if (req.method === "GET") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const error = url.searchParams.get("error");
      const errorDescription = url.searchParams.get("error_description");

      const FRONTEND_REDIRECT_URL = Deno.env.get("FRONTEND_REDIRECT_URL") || "https://influencers.app.br";
      const influencerId = state?.split(":")[0] || null;

      if (error) {
        console.error("[TikTok OAuth] Error from TikTok:", error, errorDescription);
        await logConnectionEvent(supabase, influencerId, "OAuth error from TikTok", { error, errorDescription }, true);
        return new Response(null, {
          status: 302,
          headers: { "Location": `${FRONTEND_REDIRECT_URL}/oauth/tiktok/callback?error=${encodeURIComponent(error)}` },
        });
      }

      if (!code || !state) {
        return new Response(null, {
          status: 302,
          headers: { "Location": `${FRONTEND_REDIRECT_URL}/oauth/tiktok/callback?error=missing_params` },
        });
      }

      try {
        const result = await processOAuthCallback(supabase, code, state);
        if (result.success) {
          return new Response(null, {
            status: 302,
            headers: { "Location": `${FRONTEND_REDIRECT_URL}/oauth/tiktok/callback?success=true&state=${encodeURIComponent(state)}` },
          });
        } else {
          return new Response(null, {
            status: 302,
            headers: { "Location": `${FRONTEND_REDIRECT_URL}/oauth/tiktok/callback?error=processing_failed&error_description=${encodeURIComponent(result.error || "")}` },
          });
        }
      } catch (processError: unknown) {
        const message = processError instanceof Error ? processError.message : "Unknown error";
        return new Response(null, {
          status: 302,
          headers: { "Location": `${FRONTEND_REDIRECT_URL}/oauth/tiktok/callback?error=exception&error_description=${encodeURIComponent(message)}` },
        });
      }
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function processOAuthCallback(
  supabase: any,
  code: string,
  state: string
): Promise<{ success: boolean; error?: string }> {
  const [influencerId] = state.split(":");
  console.log("[TikTok OAuth] Processing for influencer:", influencerId);

  await logConnectionEvent(supabase, influencerId, "Starting token exchange", { step: "start" });

  const TIKTOK_CLIENT_KEY = Deno.env.get("TIKTOK_CLIENT_KEY");
  const TIKTOK_CLIENT_SECRET = Deno.env.get("TIKTOK_CLIENT_SECRET");
  const TIKTOK_REDIRECT_URI = Deno.env.get("TIKTOK_REDIRECT_URI");

  if (!TIKTOK_CLIENT_KEY || !TIKTOK_CLIENT_SECRET || !TIKTOK_REDIRECT_URI) {
    throw new Error("TikTok OAuth not configured");
  }

  // Exchange code for access token
  console.log("[TikTok OAuth] Exchanging code for token...");
  const tokenResponse = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      client_secret: TIKTOK_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
      redirect_uri: TIKTOK_REDIRECT_URI,
    }),
  });

  const tokenData = await tokenResponse.json();
  console.log("[TikTok OAuth] Token response status:", tokenResponse.status);

  if (tokenData.error || !tokenData.access_token) {
    const errorMsg = tokenData.error_description || tokenData.error || "Failed to get access token";
    console.error("[TikTok OAuth] Token error:", errorMsg);
    await logConnectionEvent(supabase, influencerId, "Token exchange failed", { error: errorMsg }, true);
    throw new Error(errorMsg);
  }

  const {
    access_token,
    refresh_token,
    expires_in,
    refresh_expires_in,
    open_id,
    scope,
  } = tokenData;

  console.log("[TikTok OAuth] Got token, open_id:", open_id, "scope:", scope);
  await logConnectionEvent(supabase, influencerId, "Token obtained", { step: "token_ok", open_id, scope });

  // Fetch user info
  console.log("[TikTok OAuth] Fetching user info...");
  const userResponse = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url,username",
    {
      headers: { Authorization: `Bearer ${access_token}` },
    }
  );

  const userData = await userResponse.json();
  console.log("[TikTok OAuth] User info response:", JSON.stringify(userData));

  const userInfo = userData.data?.user || {};
  const displayName = userInfo.display_name || "";
  const username = userInfo.username || "";
  const avatarUrl = userInfo.avatar_url || "";

  await logConnectionEvent(supabase, influencerId, "User info fetched", {
    step: "user_info",
    username,
    displayName,
  });

  // Save to platform_connections table
  const expiresAt = new Date(Date.now() + (expires_in || 86400) * 1000).toISOString();
  const refreshExpiresAt = refresh_expires_in
    ? new Date(Date.now() + refresh_expires_in * 1000).toISOString()
    : null;

  const { error: upsertError } = await supabase
    .from("platform_connections")
    .upsert(
      {
        influencer_id: influencerId,
        platform: "tiktok",
        platform_user_id: open_id,
        platform_username: username || displayName,
        access_token,
        refresh_token: refresh_token || null,
        token_expires_at: expiresAt,
        is_connected: true,
        is_enabled: true,
        last_error: null,
        connection_metadata: {
          open_id,
          display_name: displayName,
          username,
          avatar_url: avatarUrl,
          scope,
          refresh_expires_at: refreshExpiresAt,
          connected_at: new Date().toISOString(),
        },
      },
      { onConflict: "influencer_id,platform" }
    );

  if (upsertError) {
    console.error("[TikTok OAuth] Database error:", upsertError);
    await logConnectionEvent(supabase, influencerId, "Database save failed", { error: upsertError.message }, true);
    throw upsertError;
  }

  await logConnectionEvent(supabase, influencerId, "TikTok connected successfully", {
    step: "completed",
    open_id,
    username,
    expiresAt,
  });

  console.log("[TikTok OAuth] Connected successfully for influencer:", influencerId);
  return { success: true };
}
