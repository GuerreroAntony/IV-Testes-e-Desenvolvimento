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
    .update({ last_seen_at: new Date().toISOString() } as any)
    .eq("id", (session as any).id);

  return { ok: true as const };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase: any = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  try {
    const body = await req.json().catch(() => ({}));
    const {
      sessionToken,
      influencerId,
      showInInstagramCards,
      showInContentFactory,
    } = body;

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

    const { data: current, error: currentError } = await supabase
      .from("influencers")
      .select("id, show_in_instagram_cards, show_in_content_factory")
      .eq("id", influencerId)
      .maybeSingle();

    if (currentError) throw currentError;
    if (!current) {
      return new Response(JSON.stringify({ error: "Influencer not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const nextShowInInstagram =
      typeof showInInstagramCards === "boolean"
        ? showInInstagramCards
        : (current as any).show_in_instagram_cards;
    const nextShowInFactory =
      typeof showInContentFactory === "boolean"
        ? showInContentFactory
        : (current as any).show_in_content_factory;

    const nextIsPublic = !!(nextShowInInstagram || nextShowInFactory);

    const updates: Record<string, boolean> = {
      is_public: nextIsPublic,
      ...(typeof showInInstagramCards === "boolean"
        ? { show_in_instagram_cards: showInInstagramCards }
        : null),
      ...(typeof showInContentFactory === "boolean"
        ? { show_in_content_factory: showInContentFactory }
        : null),
    };

    const { data: updated, error: updateError } = await supabase
      .from("influencers")
      .update(updates)
      .eq("id", influencerId)
      .select("id, is_public, show_in_instagram_cards, show_in_content_factory")
      .maybeSingle();

    if (updateError) throw updateError;

    return new Response(JSON.stringify({ success: true, influencer: updated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("admin-update-influencer-visibility error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
