import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestResult {
  step: string;
  status: "ok" | "error" | "warning";
  message: string;
  details?: Record<string, any>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const { influencerId } = await req.json();

    if (!influencerId) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing influencerId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results: TestResult[] = [];

    // Step 1: Check if account exists in database
    const { data: account, error: accountError } = await supabase
      .from("instagram_accounts")
      .select("*")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    if (accountError) {
      results.push({
        step: "database_lookup",
        status: "error",
        message: "Failed to query database",
        details: { error: accountError.message }
      });
      return new Response(
        JSON.stringify({ success: false, results }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!account) {
      results.push({
        step: "database_lookup",
        status: "error",
        message: "No Instagram account found for this influencer",
        details: { influencerId }
      });
      return new Response(
        JSON.stringify({ success: false, results }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    results.push({
      step: "database_lookup",
      status: "ok",
      message: "Account found in database",
      details: {
        ig_user_id: account.ig_user_id,
        ig_username: account.ig_username,
        is_connected: account.is_connected,
        has_token: !!account.access_token,
        token_expires_at: account.token_expires_at,
        last_error: account.last_error
      }
    });

    // Step 2: Check token expiration
    if (account.token_expires_at) {
      const expiresAt = new Date(account.token_expires_at);
      const now = new Date();
      const daysRemaining = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (expiresAt < now) {
        results.push({
          step: "token_expiration",
          status: "error",
          message: "Token has expired",
          details: { expired_at: account.token_expires_at }
        });
      } else if (daysRemaining <= 7) {
        results.push({
          step: "token_expiration",
          status: "warning",
          message: `Token expires in ${daysRemaining} days`,
          details: { expires_at: account.token_expires_at, days_remaining: daysRemaining }
        });
      } else {
        results.push({
          step: "token_expiration",
          status: "ok",
          message: `Token valid for ${daysRemaining} more days`,
          details: { expires_at: account.token_expires_at, days_remaining: daysRemaining }
        });
      }
    }

    // Step 3: Test token with Graph API (get user info)
    if (account.access_token && account.ig_user_id && account.ig_user_id !== "error") {
      try {
        const userResponse = await fetch(
          `https://graph.facebook.com/v18.0/${account.ig_user_id}?fields=id,username,profile_picture_url,followers_count,follows_count,media_count&access_token=${account.access_token}`
        );
        const userData = await userResponse.json();

        if (userData.error) {
          results.push({
            step: "api_user_info",
            status: "error",
            message: "Failed to read Instagram profile",
            details: { error: userData.error.message, code: userData.error.code }
          });
        } else {
          results.push({
            step: "api_user_info",
            status: "ok",
            message: "Successfully read Instagram profile",
            details: {
              username: userData.username,
              followers: userData.followers_count,
              following: userData.follows_count,
              media_count: userData.media_count
            }
          });
        }
      } catch (fetchError) {
        results.push({
          step: "api_user_info",
          status: "error",
          message: "Network error when calling Graph API",
          details: { error: String(fetchError) }
        });
      }

      // Step 4: Test media permissions (try to list recent media)
      try {
        const mediaResponse = await fetch(
          `https://graph.facebook.com/v18.0/${account.ig_user_id}/media?fields=id,caption,media_type,timestamp&limit=1&access_token=${account.access_token}`
        );
        const mediaData = await mediaResponse.json();

        if (mediaData.error) {
          results.push({
            step: "api_media_access",
            status: "warning",
            message: "Cannot read media (might need instagram_content_publish permission)",
            details: { error: mediaData.error.message }
          });
        } else {
          results.push({
            step: "api_media_access",
            status: "ok",
            message: `Media access working (${mediaData.data?.length || 0} items found)`,
            details: { media_count: mediaData.data?.length || 0 }
          });
        }
      } catch (fetchError) {
        results.push({
          step: "api_media_access",
          status: "warning",
          message: "Could not verify media access",
          details: { error: String(fetchError) }
        });
      }

      // Step 5: Test Page access if page_id exists
      if (account.page_id) {
        try {
          const pageResponse = await fetch(
            `https://graph.facebook.com/v18.0/${account.page_id}?fields=id,name,access_token&access_token=${account.access_token}`
          );
          const pageData = await pageResponse.json();

          if (pageData.error) {
            results.push({
              step: "api_page_access",
              status: "warning",
              message: "Cannot access Facebook Page",
              details: { error: pageData.error.message }
            });
          } else {
            results.push({
              step: "api_page_access",
              status: "ok",
              message: `Facebook Page "${pageData.name}" accessible`,
              details: { page_id: pageData.id, page_name: pageData.name }
            });
          }
        } catch (fetchError) {
          results.push({
            step: "api_page_access",
            status: "warning",
            message: "Could not verify Page access",
            details: { error: String(fetchError) }
          });
        }
      }
    } else {
      results.push({
        step: "api_validation",
        status: "error",
        message: "No valid token or user ID to test API",
        details: { has_token: !!account.access_token, ig_user_id: account.ig_user_id }
      });
    }

    // Calculate overall success
    const hasErrors = results.some(r => r.status === "error");
    const hasWarnings = results.some(r => r.status === "warning");

    // Log the test
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: hasErrors ? "AutomationBlocked" : "Published",
      message: `[Instagram Test] Connection test ${hasErrors ? "failed" : "passed"}`,
      payload: { results, overall: hasErrors ? "failed" : hasWarnings ? "warning" : "passed" }
    });

    return new Response(
      JSON.stringify({ 
        success: !hasErrors, 
        overall: hasErrors ? "failed" : hasWarnings ? "warning" : "passed",
        results 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Test connection error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
