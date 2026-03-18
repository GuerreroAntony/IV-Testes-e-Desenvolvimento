import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data: integration } = await supabase
    .from("shareboost_integrations")
    .select("location_id, access_token")
    .eq("brand_client_id", "00000000-0000-0000-0000-000000000001")
    .single();

  const token = integration!.access_token;
  const locationId = integration!.location_id;
  const profileId = "69939d4ffc287270427ab165"; // Sofia
  const VERSION = "2021-07-28";
  const BASE = "https://services.leadconnectorhq.com";

  const results: any[] = [];

  const attempts = [
    // 1) POST with locationId in path, body: profileIds + platforms + dates
    {
      label: "POST /:locationId/statistics - body: profileIds+platforms+dates",
      method: "POST",
      url: `${BASE}/social-media-posting/${locationId}/statistics`,
      body: { profileIds: [profileId], platforms: ["instagram"], startDate: "2026-02-12", endDate: "2026-02-19" },
    },
    // 2) POST with no dates (maybe it auto-uses last 7 days)
    {
      label: "POST /:locationId/statistics - body: profileIds+platforms (no dates)",
      method: "POST",
      url: `${BASE}/social-media-posting/${locationId}/statistics`,
      body: { profileIds: [profileId], platforms: ["instagram"] },
    },
    // 3) GET /:locationId/statistics with query params
    {
      label: "GET /:locationId/statistics?profileIds&platforms",
      method: "GET",
      url: `${BASE}/social-media-posting/${locationId}/statistics?profileIds=${profileId}&platforms=instagram`,
      body: null,
    },
    // 4) POST /statistics with locationId as query param (not body)
    {
      label: "POST /statistics?locationId= - body: profileIds+platforms+dates",
      method: "POST",
      url: `${BASE}/social-media-posting/statistics?locationId=${locationId}`,
      body: { profileIds: [profileId], platforms: ["instagram"], startDate: "2026-02-12", endDate: "2026-02-19" },
    },
    // 5) GET /statistics with all query params
    {
      label: "GET /statistics?locationId&profileIds&platforms",
      method: "GET",
      url: `${BASE}/social-media-posting/statistics?locationId=${locationId}&profileIds=${profileId}&platforms=instagram&startDate=2026-02-12&endDate=2026-02-19`,
      body: null,
    },
    // 6) POST /:locationId/statistics - profileIds as comma string
    {
      label: "POST /:locationId/statistics - profileIds as string",
      method: "POST",
      url: `${BASE}/social-media-posting/${locationId}/statistics`,
      body: { profileIds: profileId, platforms: "instagram", startDate: "2026-02-12", endDate: "2026-02-19" },
    },
    // 7) POST with accountIds instead of profileIds
    {
      label: "POST /:locationId/statistics - accountIds instead of profileIds",
      method: "POST",
      url: `${BASE}/social-media-posting/${locationId}/statistics`,
      body: { accountIds: [profileId], platforms: ["instagram"], startDate: "2026-02-12", endDate: "2026-02-19" },
    },
    // 8) GET /:locationId/accounts/statistics
    {
      label: "GET /:locationId/accounts/statistics",
      method: "GET",
      url: `${BASE}/social-media-posting/${locationId}/accounts/statistics`,
      body: null,
    },
  ];

  for (const attempt of attempts) {
    try {
      const fetchOpts: RequestInit = {
        method: attempt.method,
        headers: {
          Authorization: `Bearer ${token}`,
          Version: VERSION,
          ...(attempt.body ? { "Content-Type": "application/json" } : {}),
        },
        ...(attempt.body ? { body: JSON.stringify(attempt.body) } : {}),
      };

      const res = await fetch(attempt.url, fetchOpts);
      const text = await res.text();

      console.log(`[${res.status}] ${attempt.label}`);
      console.log(`  Preview: ${text.slice(0, 300)}`);

      results.push({
        label: attempt.label,
        method: attempt.method,
        url: attempt.url,
        status: res.status,
        ok: res.ok,
        preview: text.slice(0, 400),
      });
    } catch (e: any) {
      results.push({ label: attempt.label, error: e.message });
    }
  }

  return new Response(JSON.stringify({ results }, null, 2), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
