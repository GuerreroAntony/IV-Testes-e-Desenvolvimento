import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireAdminSession(supabase: any, sessionToken?: string) {
  if (!sessionToken) {
    return { ok: false as const, status: 401, error: "Not authenticated" };
  }
  const tokenHash = await hashPassword(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) {
    return { ok: false as const, status: 401, error: "Invalid session" };
  }
  await supabase
    .from("auth_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", session.id);
  return { ok: true as const };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { sessionToken, influencerId, enabled } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!influencerId) {
      return new Response(JSON.stringify({ error: "influencerId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (typeof enabled !== "boolean") {
      return new Response(JSON.stringify({ error: "enabled must be boolean" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If enabling, validate shareboost integration exists
    if (enabled) {
      const { data: links } = await supabase
        .from("influencer_shareboost_links")
        .select("id, shareboost_accounts(id, integration_id, shareboost_integrations(id, location_id, access_token, is_active))")
        .eq("influencer_id", influencerId)
        .eq("enabled", true);

      const link = links?.[0] as any;
      const integration = link?.shareboost_accounts?.shareboost_integrations;

      if (!integration?.is_active || !integration?.location_id || !integration?.access_token) {
        return new Response(JSON.stringify({ error: "Integração Shareboost não configurada para este influencer" }), {
          status: 422,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from("influencers")
      .update({
        auto_publish_enabled: enabled,
        auto_publish_updated_at: new Date().toISOString(),
        auto_publish_updated_by: "admin",
      })
      .eq("id", influencerId)
      .select("id, name, auto_publish_enabled")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      return new Response(JSON.stringify({ error: "Influencer not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sync posting_rules table so the scheduler picks up the change
    await supabase
      .from("posting_rules")
      .update({ auto_publish_enabled: enabled, updated_at: new Date().toISOString() })
      .eq("influencer_id", influencerId);

    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "SettingsChanged",
      message: `Auto Publish ${enabled ? "ativado" : "desativado"}`,
      payload: { auto_publish_enabled: enabled },
    });

    console.log(`[admin-toggle-auto-publish] ${updated.name}: auto_publish_enabled = ${enabled}`);

    return new Response(JSON.stringify({ success: true, influencer: updated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[admin-toggle-auto-publish] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
