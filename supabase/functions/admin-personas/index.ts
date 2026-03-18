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
    .select("id, expires_at, user_email")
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

  return { ok: true as const, session };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase: any = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { action, sessionToken, influencerId } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "get") {
      if (!influencerId) {
        return new Response(JSON.stringify({ error: "Missing influencerId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data, error } = await supabase
        .from("personas")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return new Response(JSON.stringify({ persona: data ?? null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
