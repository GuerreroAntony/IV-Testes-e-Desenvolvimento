import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TestResult {
  step: string;
  status: "ok" | "error" | "warning";
  details: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId } = await req.json();
    if (!influencerId) {
      return new Response(JSON.stringify({ error: "Missing influencerId" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const results: TestResult[] = [];

    // Step 1: Check database record
    const { data: connection, error: dbError } = await supabase
      .from("platform_connections")
      .select("*")
      .eq("influencer_id", influencerId)
      .eq("platform", "tiktok")
      .maybeSingle();

    if (dbError || !connection) {
      results.push({ step: "Database Lookup", status: "error", details: "No TikTok connection found" });
      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    results.push({ step: "Database Lookup", status: "ok", details: `Found connection for @${connection.platform_username}` });

    // Step 2: Check token expiration
    const expiresAt = new Date(connection.token_expires_at);
    const now = new Date();
    if (expiresAt < now) {
      results.push({ step: "Token Expiration", status: "error", details: `Token expired at ${expiresAt.toISOString()}` });
    } else {
      const daysLeft = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      results.push({
        step: "Token Expiration",
        status: daysLeft < 7 ? "warning" : "ok",
        details: `Token expires in ${daysLeft} days`,
      });
    }

    // Step 3: Test user info endpoint
    try {
      const userResponse = await fetch(
        "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username",
        { headers: { Authorization: `Bearer ${connection.access_token}` } }
      );
      const userData = await userResponse.json();

      if (userResponse.ok && userData.data?.user) {
        results.push({
          step: "User Info API",
          status: "ok",
          details: `User: @${userData.data.user.username || userData.data.user.display_name}`,
        });
      } else {
        results.push({
          step: "User Info API",
          status: "error",
          details: `API error: ${userData.error?.message || userResponse.status}`,
        });
      }
    } catch (e) {
      results.push({ step: "User Info API", status: "error", details: `Fetch error: ${e}` });
    }

    // Step 4: Test video list access
    try {
      const videoResponse = await fetch(
        "https://open.tiktokapis.com/v2/video/list/?fields=id,title,create_time",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${connection.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ max_count: 1 }),
        }
      );
      const videoData = await videoResponse.json();

      if (videoResponse.ok) {
        const count = videoData.data?.videos?.length || 0;
        results.push({ step: "Video List API", status: "ok", details: `Access confirmed (${count} videos fetched)` });
      } else {
        results.push({
          step: "Video List API",
          status: "warning",
          details: `API response: ${videoData.error?.message || videoResponse.status}`,
        });
      }
    } catch (e) {
      results.push({ step: "Video List API", status: "warning", details: `Fetch error: ${e}` });
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
