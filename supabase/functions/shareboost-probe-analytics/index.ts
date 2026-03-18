import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-session-token",
};

const LC_BASE = "https://services.leadconnectorhq.com";
const LC_VERSION = "2021-07-28";

async function callLC(url: string, token: string) {
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Version: LC_VERSION,
        "Content-Type": "application/json",
      },
    });
    const body = await res.text();
    let parsed: any = null;
    try { parsed = JSON.parse(body); } catch { parsed = body; }
    return { status: res.status, ok: res.ok, data: parsed };
  } catch (e: any) {
    return { status: 0, ok: false, data: null, error: e.message };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Fetch integration for "Influencer OS" (default client)
  const { data: integration } = await supabase
    .from("shareboost_integrations")
    .select("*")
    .eq("brand_client_id", "00000000-0000-0000-0000-000000000001")
    .single();

  if (!integration) {
    return new Response(JSON.stringify({ error: "No integration found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const token = integration.access_token;
  const locationId = integration.location_id;

  // Sofia's account identifiers from DB
  const accountId = "69939d07fc287219f67a7724_kf83Swb92i5lvZ2KFIop_17841479975833676";
  const originId = "17841479975833676"; // Instagram User ID
  const profileId = "69939d4ffc287270427ab165"; // LC profileId

  console.log("=== PROBE ANALYTICS ===");
  console.log("Location:", locationId);
  console.log("Account:", accountId);

  // === PROBE ALL POSSIBLE ENDPOINTS ===
  const endpoints = [
    // 1) Account list (already confirmed working)
    `${LC_BASE}/social-media-posting/${locationId}/accounts`,

    // 2) Statistics endpoint (social planner advanced analytics)
    `${LC_BASE}/social-media-posting/${locationId}/statistics?accountIds=${accountId}&startDate=${getStartDate(30)}&endDate=${getEndDate()}`,
    `${LC_BASE}/social-media-posting/${locationId}/statistics?accountIds=${encodeURIComponent(accountId)}&startDate=${getStartDate(30)}&endDate=${getEndDate()}&offset=0&limit=10`,

    // 3) Individual account analytics
    `${LC_BASE}/social-media-posting/${locationId}/accounts/${accountId}/statistics`,
    `${LC_BASE}/social-media-posting/${locationId}/accounts/${accountId}/analytics`,
    `${LC_BASE}/social-media-posting/${locationId}/accounts/${accountId}/insights`,

    // 4) Profile-based routes
    `${LC_BASE}/social-media-posting/${locationId}/profiles/${profileId}/statistics`,
    `${LC_BASE}/social-media-posting/${locationId}/profiles/${profileId}/insights`,

    // 5) Posts analytics
    `${LC_BASE}/social-media-posting/${locationId}/posts?accountIds=${accountId}&limit=5`,

    // 6) Social media analytics v2 style
    `${LC_BASE}/social-media-posting/analytics/${locationId}?accountIds=${accountId}`,
    `${LC_BASE}/social-media-posting/statistics/${locationId}?accountIds=${accountId}`,

    // 7) General analytics endpoints
    `${LC_BASE}/analytics/social/${locationId}?accountId=${accountId}`,

    // 8) Instagram-specific
    `${LC_BASE}/social-media-posting/${locationId}/instagram/insights?accountId=${accountId}`,
    
    // 9) Try fetching all posts with stats
    `${LC_BASE}/social-media-posting/${locationId}/posts?accounts=${accountId}&limit=3&includeStats=true`,

    // 10) Statistics with date range (no account filter)
    `${LC_BASE}/social-media-posting/${locationId}/statistics?startDate=${getStartDate(7)}&endDate=${getEndDate()}`,
  ];

  const results: Record<string, any> = {};

  for (const url of endpoints) {
    const key = url.replace(`${LC_BASE}/social-media-posting/${locationId}`, "").replace(`${LC_BASE}`, "");
    console.log("Testing:", key);
    const result = await callLC(url, token);
    results[key] = {
      status: result.status,
      ok: result.ok,
      // Truncate large responses
      data: result.ok ? JSON.stringify(result.data).slice(0, 2000) : JSON.stringify(result.data).slice(0, 500),
    };
  }

  console.log("=== PROBE COMPLETE ===");

  return new Response(JSON.stringify({
    probe: "shareboost-analytics",
    locationId,
    accountId,
    originId,
    results,
  }, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});

function getStartDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function getEndDate(): string {
  return new Date().toISOString().slice(0, 10);
}
