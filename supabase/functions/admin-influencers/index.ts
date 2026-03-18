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
    return { ok: false as const, status: 401, error: "Not authenticated", role: null as string | null };
  }

  const tokenHash = await hashPassword(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at, user_email")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) {
    return { ok: false as const, status: 401, error: "Invalid session", role: null as string | null };
  }

  await supabase
    .from("auth_sessions")
    .update({ last_seen_at: new Date().toISOString() } as any)
    .eq("id", (session as any).id);

  // Lookup admin role
  const email = (session as any).user_email || "";
  const { data: roleRow } = await supabase
    .from("admin_user_roles")
    .select("role")
    .eq("user_email", email)
    .maybeSingle();

  return { ok: true as const, session, role: (roleRow?.role || "admin") as string };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase: any = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { action, sessionToken, influencerId, rejectionReason } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const actorEmail = (auth.session as any)?.user_email as string | undefined;
    const actorRole = auth.role;
    let actorProfileId: string | null = null;
    if (actorEmail) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", actorEmail)
        .maybeSingle();
      actorProfileId = (profile as any)?.id ?? null;
    }

    // Block sales from mutation actions
    const readOnlyActions = new Set(["list", "get"]);
    if (actorRole === "sales" && !readOnlyActions.has(action)) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "list") {
      const { data: influencers, error } = await supabase
        .from("influencers")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return new Response(JSON.stringify({ influencers }), {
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

      const { data: influencer, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return new Response(JSON.stringify({ influencer: influencer ?? null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "approve") {
      if (!influencerId) {
        return new Response(JSON.stringify({ error: "Missing influencerId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const approvedAt = new Date().toISOString();
      const { error } = await supabase
        .from("influencers")
        .update({
          subscription_status: "active",
          approved_at: approvedAt,
          approved_by: actorProfileId,
          status: "Active",
        } as any)
        .eq("id", influencerId);

      if (error) throw error;

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Published",
        message: "Influenciador aprovado por admin",
        payload: { action: "admin_approved", approved_by: actorProfileId, approved_by_email: actorEmail },
      } as any);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "reject") {
      if (!influencerId) {
        return new Response(JSON.stringify({ error: "Missing influencerId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!rejectionReason || String(rejectionReason).trim().length === 0) {
        return new Response(JSON.stringify({ error: "Missing rejectionReason" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const now = new Date().toISOString();
      const { error } = await supabase
        .from("influencers")
        .update({
          subscription_status: "rejected",
          status: "Archived",
          archived_at: now,
          notes: `REJEITADO: ${rejectionReason}`,
        } as any)
        .eq("id", influencerId);

      if (error) throw error;

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Paused",
        message: `Influenciador rejeitado: ${rejectionReason}`,
        payload: { action: "admin_rejected", rejected_by: actorProfileId, rejected_by_email: actorEmail, reason: rejectionReason },
      } as any);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "update") {
      const { updates } = body;
      if (!influencerId) {
        return new Response(JSON.stringify({ error: "Missing influencerId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!updates || typeof updates !== "object") {
        return new Response(JSON.stringify({ error: "Missing updates object" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { error } = await supabase
        .from("influencers")
        .update(updates)
        .eq("id", influencerId);

      if (error) throw error;

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "TextGenerated",
        message: "Influenciador atualizado via admin",
        payload: { action: "admin_update", updated_by: actorProfileId, updated_by_email: actorEmail, fields: Object.keys(updates) },
      } as any);

      return new Response(JSON.stringify({ success: true }), {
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
