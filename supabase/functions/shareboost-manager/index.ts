import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdminSession } from "../_shared/admin-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-session-token, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LEADCONNECTOR_API = "https://services.leadconnectorhq.com/social-media-posting";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Auth check
  const sessionToken = req.headers.get("x-session-token") || undefined;
  const auth = await requireAdminSession(supabase, sessionToken);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { action, integrationId, brandClientId, locationId, accessToken } = await req.json();

    // ACTION: save - Save or update integration credentials
    if (action === "save") {
      if (!brandClientId || !locationId || !accessToken) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data, error } = await supabase
        .from("shareboost_integrations")
        .upsert({
          brand_client_id: brandClientId,
          location_id: locationId,
          access_token: accessToken,
          is_active: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: "brand_client_id" })
        .select()
        .single();

      if (error) throw error;

      return new Response(JSON.stringify({ success: true, integration: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ACTION: test - Test connection by fetching accounts
    if (action === "test") {
      if (!integrationId) {
        return new Response(JSON.stringify({ error: "Missing integrationId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: integration } = await supabase
        .from("shareboost_integrations")
        .select("*")
        .eq("id", integrationId)
        .single();

      if (!integration) {
        return new Response(JSON.stringify({ error: "Integration not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const response = await fetch(
        `${LEADCONNECTOR_API}/${integration.location_id}/accounts`,
        {
          headers: {
            Authorization: `Bearer ${integration.access_token}`,
            Version: "2021-07-28",
          },
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        return new Response(JSON.stringify({ 
          success: false, 
          error: `API returned ${response.status}: ${errorText}` 
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const data = await response.json();
      // LeadConnector nests: { results: { accounts: [...] } }
      const accountsList = data?.results?.accounts || data?.accounts || (Array.isArray(data) ? data : []);
      return new Response(JSON.stringify({ 
        success: true, 
        accounts: accountsList,
        count: accountsList.length
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ACTION: sync - Sync accounts from Shareboost and save locally
    if (action === "sync") {
      if (!integrationId) {
        return new Response(JSON.stringify({ error: "Missing integrationId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: integration } = await supabase
        .from("shareboost_integrations")
        .select("*")
        .eq("id", integrationId)
        .single();

      if (!integration) {
        return new Response(JSON.stringify({ error: "Integration not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const apiUrl = `${LEADCONNECTOR_API}/${integration.location_id}/accounts`;
      console.log("[sync] Fetching accounts from:", apiUrl);
      
      const response = await fetch(apiUrl, {
          headers: {
            Authorization: `Bearer ${integration.access_token}`,
            Version: "2021-07-28",
          },
        }
      );

      const rawBody = await response.text();
      console.log("[sync] API status:", response.status, "body:", rawBody.slice(0, 2000));

      if (!response.ok) {
        throw new Error(`API returned ${response.status}: ${rawBody}`);
      }

      let accountsData: any;
      try { accountsData = JSON.parse(rawBody); } catch { accountsData = {}; }
      
      // LeadConnector nests: { results: { accounts: [...] } }
      const accounts = accountsData?.results?.accounts
        || accountsData?.accounts
        || accountsData?.data
        || (Array.isArray(accountsData) ? accountsData : []);

      console.log("[sync] Found", accounts.length, "accounts to process");

      let synced = 0;
      for (const acc of accounts) {
        const accountId = acc.id || acc._id || acc.accountId;
        const platform = (acc.platform || acc.type || "unknown").toLowerCase();
        const displayName = acc.name || acc.displayName || acc.username || acc.firstName || accountId;
        const avatarUrl = acc.avatar || acc.profilePicture || acc.avatarUrl || null;

        console.log("[sync] Processing account:", { accountId, platform, displayName });

        if (!accountId) {
          console.log("[sync] Skipping account with no id:", JSON.stringify(acc).slice(0, 300));
          continue;
        }

        const { error } = await supabase
          .from("shareboost_accounts")
          .upsert({
            integration_id: integrationId,
            account_id: accountId,
            platform,
            display_name: displayName,
            avatar_url: avatarUrl,
            meta: acc,
          }, { onConflict: "integration_id,account_id" });

        if (error) {
          console.error("[sync] Upsert error for", accountId, error);
        } else {
          synced++;
        }
      }

      // Update last_synced_at
      await supabase
        .from("shareboost_integrations")
        .update({ last_synced_at: new Date().toISOString() })
        .eq("id", integrationId);

      return new Response(JSON.stringify({ 
        success: true, 
        synced,
        total: accounts.length 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Shareboost manager error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
