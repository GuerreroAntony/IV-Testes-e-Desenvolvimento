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
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { sessionToken, entityType, entityId, userId } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!entityType || !entityId) {
      return new Response(JSON.stringify({ error: "entityType and entityId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (entityType === "influencer") {
      const { error } = await supabase
        .from("influencers")
        .update({ created_by: userId ?? null })
        .eq("id", entityId);
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Assign influencer to a brand client (B2B flow)
    if (entityType === "influencer_brand_client") {
      const brandClientId = body.brandClientId ?? null;
      
      // Build update object - set brand_client_id and owner_type
      const updateData: any = { 
        brand_client_id: brandClientId,
        owner_type: brandClientId ? 'brand' : null,
      };
      
      const { error } = await supabase
        .from("influencers")
        .update(updateData)
        .eq("id", entityId);
      
      if (error) throw error;
      
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (entityType === "campaign") {
      const { error } = await supabase
        .from("campaigns")
        .update({ b2c_user_id: userId ?? null })
        .eq("id", entityId);
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid entityType" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("admin-assign-owner error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
