import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper to log connection events to activity_logs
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
      message: `[Instagram OAuth] ${message}`,
      payload: { ...payload, timestamp: new Date().toISOString() },
    });
  } catch (e) {
    console.error("[logConnectionEvent] Failed to log:", e);
  }
}

serve(async (req) => {
  const url = new URL(req.url);
  
  // Initialize Supabase client early for logging
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  // Log request details
  console.log("[OAuth Callback] Request received:", {
    method: req.method,
    url: req.url,
    searchParams: Object.fromEntries(url.searchParams.entries()),
  });

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    console.log("[OAuth Callback] CORS preflight request");
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Handle POST request from frontend
    if (req.method === "POST") {
      console.log("[OAuth Callback] Processing POST request from frontend");
      const body = await req.json();
      const { code, state } = body;
      console.log("[OAuth Callback] POST body:", { 
        code: code ? `${code.substring(0, 20)}...` : "missing", 
        state: state ? "present" : "missing" 
      });

      if (!code || !state) {
        console.error("[OAuth Callback] Missing code or state in POST body");
        return new Response(
          JSON.stringify({ success: false, error: "Missing code or state" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const result = await processOAuthCallback(supabase, code, state);
      console.log("[OAuth Callback] POST result:", result);
      return new Response(
        JSON.stringify(result),
        { 
          status: result.success ? 200 : 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    // Handle OAuth callback (GET request from Facebook redirect)
    if (req.method === "GET") {
      console.log("[OAuth Callback] Processing GET request (Facebook redirect)");
      
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const error = url.searchParams.get("error");
      const errorDescription = url.searchParams.get("error_description");
      const test = url.searchParams.get("test");
      
      console.log("[OAuth Callback] GET params:", {
        code: code ? `${code.substring(0, 20)}...` : "missing",
        state: state ? "present" : "missing",
        error,
        errorDescription,
        test,
      });

      // Handle test request
      if (test) {
        console.log("[OAuth Callback] Test request received");
        await logConnectionEvent(supabase, null, "Test ping successful", { test: true });
        return new Response(
          JSON.stringify({ 
            success: true, 
            message: "OAuth callback function is working",
            timestamp: new Date().toISOString(),
            config: {
              hasAppId: !!Deno.env.get("INSTAGRAM_APP_ID"),
              hasAppSecret: !!Deno.env.get("INSTAGRAM_APP_SECRET"),
              hasRedirectUri: !!Deno.env.get("INSTAGRAM_REDIRECT_URI"),
              hasFrontendUrl: !!Deno.env.get("FRONTEND_REDIRECT_URL"),
              redirectUri: Deno.env.get("INSTAGRAM_REDIRECT_URI"),
              frontendUrl: Deno.env.get("FRONTEND_REDIRECT_URL"),
            }
          }),
          { 
            status: 200, 
            headers: { ...corsHeaders, "Content-Type": "application/json" } 
          }
        );
      }

      // Get frontend redirect URL
      const FRONTEND_REDIRECT_URL = Deno.env.get("FRONTEND_REDIRECT_URL") || "https://influencers.app.br";
      console.log("[OAuth Callback] Frontend redirect URL:", FRONTEND_REDIRECT_URL);

      // Log arrival at callback
      const influencerId = state?.split(":")[0] || null;
      await logConnectionEvent(supabase, influencerId, "OAuth callback received", {
        hasCode: !!code,
        hasState: !!state,
        hasError: !!error,
        errorDescription,
      });

      if (error) {
        console.error("[OAuth Callback] OAuth error from Facebook:", error, errorDescription);
        await logConnectionEvent(supabase, influencerId, "OAuth error from Facebook", { error, errorDescription }, true);
        const errorUrl = `${FRONTEND_REDIRECT_URL}/oauth/instagram/callback?error=${encodeURIComponent(error)}&error_description=${encodeURIComponent(errorDescription || "")}`;
        return new Response(null, {
          status: 302,
          headers: { "Location": errorUrl },
        });
      }

      if (!code || !state) {
        console.error("[OAuth Callback] Missing code or state in GET request");
        await logConnectionEvent(supabase, null, "Missing OAuth parameters", { code: !!code, state: !!state }, true);
        const errorUrl = `${FRONTEND_REDIRECT_URL}/oauth/instagram/callback?error=missing_params&error_description=${encodeURIComponent("Missing code or state")}`;
        return new Response(null, {
          status: 302,
          headers: { "Location": errorUrl },
        });
      }

      try {
        const result = await processOAuthCallback(supabase, code, state);
        console.log("[OAuth Callback] GET OAuth result:", result);
        
        if (result.success) {
          const successUrl = `${FRONTEND_REDIRECT_URL}/oauth/instagram/callback?success=true&state=${encodeURIComponent(state)}`;
          console.log("[OAuth Callback] Redirecting to success URL:", successUrl);
          return new Response(null, {
            status: 302,
            headers: { "Location": successUrl },
          });
        } else {
          await logConnectionEvent(supabase, influencerId, "OAuth processing failed", { error: result.error }, true);
          const errorUrl = `${FRONTEND_REDIRECT_URL}/oauth/instagram/callback?error=processing_failed&error_description=${encodeURIComponent(result.error || "Unknown error")}`;
          console.log("[OAuth Callback] Redirecting to error URL:", errorUrl);
          return new Response(null, {
            status: 302,
            headers: { "Location": errorUrl },
          });
        }
      } catch (processError: unknown) {
        console.error("[OAuth Callback] Error processing OAuth:", processError);
        const message = processError instanceof Error ? processError.message : "Unknown error";
        await logConnectionEvent(supabase, influencerId, "OAuth processing exception", { error: message }, true);
        const errorUrl = `${FRONTEND_REDIRECT_URL}/oauth/instagram/callback?error=exception&error_description=${encodeURIComponent(message)}`;
        return new Response(null, {
          status: 302,
          headers: { "Location": errorUrl },
        });
      }
    }

    console.log("[OAuth Callback] Method not allowed:", req.method);
    return new Response(
      JSON.stringify({ error: "Method not allowed" }), 
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    console.error("[OAuth Callback] Unhandled error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function processOAuthCallback(
  supabase: any,
  code: string, 
  state: string
): Promise<{ success: boolean; error?: string }> {
  console.log("[processOAuthCallback] Starting OAuth processing");
  
  // Parse influencer ID from state
  const [influencerId] = state.split(":");
  console.log("[processOAuthCallback] Influencer ID:", influencerId);

  // Log start of processing
  await logConnectionEvent(supabase, influencerId, "Starting token exchange", { step: "start" });

  const INSTAGRAM_APP_ID = Deno.env.get("INSTAGRAM_APP_ID");
  const INSTAGRAM_APP_SECRET = Deno.env.get("INSTAGRAM_APP_SECRET");
  const INSTAGRAM_REDIRECT_URI = Deno.env.get("INSTAGRAM_REDIRECT_URI");

  console.log("[processOAuthCallback] Environment check:", {
    hasAppId: !!INSTAGRAM_APP_ID,
    hasAppSecret: !!INSTAGRAM_APP_SECRET,
    hasRedirectUri: !!INSTAGRAM_REDIRECT_URI,
    redirectUri: INSTAGRAM_REDIRECT_URI,
  });

  if (!INSTAGRAM_APP_ID || !INSTAGRAM_APP_SECRET || !INSTAGRAM_REDIRECT_URI) {
    console.error("[processOAuthCallback] Missing Instagram OAuth configuration");
    await logConnectionEvent(supabase, influencerId, "Missing OAuth configuration", {}, true);
    throw new Error("Instagram OAuth not configured");
  }

  console.log("[processOAuthCallback] Exchanging code for access token...");
  await logConnectionEvent(supabase, influencerId, "Exchanging code for token", { step: "token_exchange" });

  // Exchange code for access token
  const tokenUrl = `https://graph.facebook.com/v18.0/oauth/access_token`;
  const tokenBody = new URLSearchParams({
    client_id: INSTAGRAM_APP_ID,
    client_secret: INSTAGRAM_APP_SECRET,
    redirect_uri: INSTAGRAM_REDIRECT_URI,
    code,
  });
  
  console.log("[processOAuthCallback] Token request URL:", tokenUrl);

  const tokenResponse = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody,
  });

  const tokenData = await tokenResponse.json();
  console.log("[processOAuthCallback] Token response status:", tokenResponse.status);
  console.log("[processOAuthCallback] Token response:", JSON.stringify(tokenData, null, 2));

  if (tokenData.error) {
    console.error("[processOAuthCallback] Token error:", tokenData.error);
    await logConnectionEvent(supabase, influencerId, "Token exchange failed", { 
      error: tokenData.error.message || tokenData.error,
      step: "token_exchange_failed"
    }, true);
    
    // Save error to database
    await supabase.from("instagram_accounts").upsert({
      influencer_id: influencerId,
      ig_user_id: "error",
      access_token: "",
      is_connected: false,
      last_error: tokenData.error.message || JSON.stringify(tokenData.error),
      updated_at: new Date().toISOString(),
    }, { onConflict: "influencer_id" });
    
    throw new Error(tokenData.error.message || "Failed to get access token");
  }

  const { access_token, expires_in } = tokenData;
  console.log("[processOAuthCallback] Got short-lived token, expires in:", expires_in);
  await logConnectionEvent(supabase, influencerId, "Short-lived token obtained", { step: "short_token_ok" });

  // Exchange short-lived token for long-lived token
  console.log("[processOAuthCallback] Exchanging for long-lived token...");
  const longLivedUrl = `https://graph.facebook.com/v18.0/oauth/access_token?` +
    `grant_type=fb_exchange_token` +
    `&client_id=${INSTAGRAM_APP_ID}` +
    `&client_secret=${INSTAGRAM_APP_SECRET}` +
    `&fb_exchange_token=${access_token}`;

  const longLivedResponse = await fetch(longLivedUrl);
  const longLivedData = await longLivedResponse.json();
  console.log("[processOAuthCallback] Long-lived token response status:", longLivedResponse.status);
  console.log("[processOAuthCallback] Long-lived token response:", JSON.stringify(longLivedData, null, 2));

  const longLivedToken = longLivedData.access_token || access_token;
  const tokenExpiry = longLivedData.expires_in || expires_in || 5184000; // Default 60 days
  await logConnectionEvent(supabase, influencerId, "Long-lived token obtained", { 
    step: "long_token_ok",
    expiresIn: tokenExpiry
  });

  // Get Facebook Pages
  console.log("[processOAuthCallback] Fetching Facebook Pages...");
  const pagesResponse = await fetch(
    `https://graph.facebook.com/v18.0/me/accounts?access_token=${longLivedToken}`
  );
  const pagesData = await pagesResponse.json();
  console.log("[processOAuthCallback] Pages response status:", pagesResponse.status);
  console.log("[processOAuthCallback] Pages response:", JSON.stringify(pagesData, null, 2));

  await logConnectionEvent(supabase, influencerId, "Facebook Pages fetched", { 
    step: "pages_fetched",
    pageCount: pagesData.data?.length || 0,
    pageNames: pagesData.data?.map((p: any) => p.name) || []
  });

  if (!pagesData.data || pagesData.data.length === 0) {
    console.error("[processOAuthCallback] No Facebook Pages found");
    await logConnectionEvent(supabase, influencerId, "No Facebook Pages found", { step: "no_pages" }, true);
    
    // Save error to database
    await supabase.from("instagram_accounts").upsert({
      influencer_id: influencerId,
      ig_user_id: "error",
      access_token: "",
      is_connected: false,
      last_error: "No Facebook Pages found. Make sure your Instagram account is connected to a Facebook Page.",
      updated_at: new Date().toISOString(),
    }, { onConflict: "influencer_id" });
    
    throw new Error("No Facebook Pages found. Make sure your Instagram account is connected to a Facebook Page.");
  }

  // Get Instagram Business Account for the first page
  const page = pagesData.data[0];
  const pageAccessToken = page.access_token;
  const pageId = page.id;
  console.log("[processOAuthCallback] Using page:", page.name, pageId);

  console.log("[processOAuthCallback] Fetching Instagram Business Account...");
  const igAccountResponse = await fetch(
    `https://graph.facebook.com/v18.0/${pageId}?fields=instagram_business_account&access_token=${pageAccessToken}`
  );
  const igAccountData = await igAccountResponse.json();
  console.log("[processOAuthCallback] IG Account response status:", igAccountResponse.status);
  console.log("[processOAuthCallback] IG Account response:", JSON.stringify(igAccountData, null, 2));

  await logConnectionEvent(supabase, influencerId, "Instagram account lookup", { 
    step: "ig_lookup",
    pageId,
    pageName: page.name,
    hasIgAccount: !!igAccountData.instagram_business_account
  });

  if (!igAccountData.instagram_business_account) {
    console.error("[processOAuthCallback] No Instagram Business account found");
    await logConnectionEvent(supabase, influencerId, "No Instagram Business account on Page", { 
      step: "no_ig_account",
      pageId,
      pageName: page.name
    }, true);
    
    // Save error to database
    await supabase.from("instagram_accounts").upsert({
      influencer_id: influencerId,
      ig_user_id: "error",
      access_token: "",
      is_connected: false,
      last_error: `No Instagram Business account connected to Facebook Page "${page.name}"`,
      updated_at: new Date().toISOString(),
    }, { onConflict: "influencer_id" });
    
    throw new Error("No Instagram Business account connected to this Facebook Page");
  }

  const igUserId = igAccountData.instagram_business_account.id;
  console.log("[processOAuthCallback] Instagram User ID:", igUserId);

  // Get Instagram username
  console.log("[processOAuthCallback] Fetching Instagram username...");
  const igUserResponse = await fetch(
    `https://graph.facebook.com/v18.0/${igUserId}?fields=username&access_token=${pageAccessToken}`
  );
  const igUserData = await igUserResponse.json();
  const igUsername = igUserData.username;
  console.log("[processOAuthCallback] Instagram username:", igUsername);

  await logConnectionEvent(supabase, influencerId, "Instagram user resolved", { 
    step: "ig_user_resolved",
    igUserId,
    igUsername
  });

  // Save to database
  console.log("[processOAuthCallback] Saving to database...");
  const expiresAt = new Date(Date.now() + tokenExpiry * 1000).toISOString();

  const { error: upsertError } = await supabase
    .from("instagram_accounts")
    .upsert({
      influencer_id: influencerId,
      ig_user_id: igUserId,
      ig_username: igUsername,
      page_id: pageId,
      access_token: pageAccessToken,
      token_expires_at: expiresAt,
      is_connected: true,
      last_error: null,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: "influencer_id",
    });

  if (upsertError) {
    console.error("[processOAuthCallback] Database upsert error:", upsertError);
    await logConnectionEvent(supabase, influencerId, "Database save failed", { 
      step: "db_error",
      error: upsertError.message
    }, true);
    throw upsertError;
  }
  console.log("[processOAuthCallback] Database upsert successful");

  // Log success
  await logConnectionEvent(supabase, influencerId, "Instagram connected successfully", { 
    step: "completed",
    igUserId,
    igUsername,
    pageId,
    expiresAt,
    persisted: true
  });

  console.log("[processOAuthCallback] Instagram connected successfully for influencer:", influencerId);

  return { success: true };
}
