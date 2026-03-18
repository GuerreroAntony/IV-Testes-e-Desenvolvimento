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
    const { sessionToken, influencerId, status } = body;

    // Validate admin session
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

    if (!status || !["Active", "Paused"].includes(status)) {
      return new Response(JSON.stringify({ error: "Invalid status. Must be 'Active' or 'Paused'" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify influencer exists
    const { data: current, error: currentError } = await supabase
      .from("influencers")
      .select("id, name, status")
      .eq("id", influencerId)
      .maybeSingle();

    if (currentError) throw currentError;
    if (!current) {
      return new Response(JSON.stringify({ error: "Influencer not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Update status
    const { data: updated, error: updateError } = await supabase
      .from("influencers")
      .update({ status })
      .eq("id", influencerId)
      .select("id, name, status")
      .maybeSingle();

    if (updateError) throw updateError;

    // Log the activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: status === "Paused" ? "Paused" : "Published",
      message: `Influencer status changed to ${status}`,
      payload: { previous_status: current.status, new_status: status },
    });

    console.log(`[admin-update-influencer-status] Updated ${current.name} from ${current.status} to ${status}`);

    return new Response(JSON.stringify({ success: true, influencer: updated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("[admin-update-influencer-status] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
