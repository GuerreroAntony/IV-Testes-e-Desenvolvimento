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
    const { action, sessionToken, userId } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "list") {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url, created_at")
        .order("created_at", { ascending: false });
      if (profilesError) throw profilesError;

      const { data: influencers, error: infError } = await supabase
        .from("influencers")
        .select("created_by")
        .not("created_by", "is", null);
      if (infError) throw infError;

      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("b2c_user_id")
        .not("b2c_user_id", "is", null);
      if (campError) throw campError;

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (rolesError) throw rolesError;

      const infCountMap = new Map<string, number>();
      (influencers ?? []).forEach((i: any) => {
        const k = i.created_by as string;
        infCountMap.set(k, (infCountMap.get(k) || 0) + 1);
      });

      const campCountMap = new Map<string, number>();
      (campaigns ?? []).forEach((c: any) => {
        const k = c.b2c_user_id as string;
        campCountMap.set(k, (campCountMap.get(k) || 0) + 1);
      });

      const rolesMap = new Map<string, string[]>();
      (roles ?? []).forEach((r: any) => {
        const list = rolesMap.get(r.user_id as string) || [];
        list.push(r.role as string);
        rolesMap.set(r.user_id as string, list);
      });

      const users = (profiles ?? []).map((p: any) => ({
        ...p,
        influencer_count: infCountMap.get(p.id) || 0,
        campaign_count: campCountMap.get(p.id) || 0,
        roles: rolesMap.get(p.id) || [],
      }));

      return new Response(JSON.stringify({ users }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "options") {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .order("full_name", { ascending: true });
      if (error) throw error;
      return new Response(JSON.stringify({ users: data ?? [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "detail") {
      if (!userId) {
        return new Response(JSON.stringify({ error: "userId required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (profileError) throw profileError;

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      if (rolesError) throw rolesError;

      // Also fetch admin_user_roles for this user's email
      let adminRole: string | null = null;
      if (profile?.email) {
        const { data: adminRoleRow } = await supabase
          .from("admin_user_roles")
          .select("role")
          .eq("user_email", profile.email)
          .maybeSingle();
        adminRole = adminRoleRow?.role || null;
      }

      const { data: influencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle, niche, status, profile_photo_url, created_at")
        .eq("created_by", userId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (infError) throw infError;

      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, status, created_at, brand_name")
        .eq("b2c_user_id", userId)
        .order("created_at", { ascending: false });
      if (campError) throw campError;

      return new Response(
        JSON.stringify({
          profile,
          roles: (roles ?? []).map((r: any) => r.role),
          admin_role: adminRole,
          influencers: influencers ?? [],
          campaigns: campaigns ?? [],
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "updateRole") {
      const { role, add } = body;
      if (!userId || !role) {
        return new Response(JSON.stringify({ error: "userId and role required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (add) {
        // Add role
        const { error } = await supabase
          .from("user_roles")
          .upsert({ user_id: userId, role }, { onConflict: "user_id,role" });
        if (error) throw error;
      } else {
        // Remove role
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", userId)
          .eq("role", role);
        if (error) throw error;
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "listAdminRoles") {
      const { data, error } = await supabase
        .from("admin_user_roles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return new Response(JSON.stringify({ roles: data ?? [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "setAdminRole") {
      const { email, role } = body;
      if (!email || !role || !["admin", "sales"].includes(role)) {
        return new Response(JSON.stringify({ error: "email and role (admin|sales) required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error } = await supabase
        .from("admin_user_roles")
        .upsert({ user_email: email, role, updated_at: new Date().toISOString() }, { onConflict: "user_email" });
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "deleteAdminRole") {
      const { email } = body;
      if (!email) {
        return new Response(JSON.stringify({ error: "email required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error } = await supabase
        .from("admin_user_roles")
        .delete()
        .eq("user_email", email);
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "resetPassword") {
      if (!userId) {
        return new Response(JSON.stringify({ error: "userId required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const newPassword = body.newPassword as string | undefined;
      // Generate random password if not provided
      const password = newPassword && newPassword.length >= 6
        ? newPassword
        : Array.from(crypto.getRandomValues(new Uint8Array(12)))
            .map(b => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 58])
            .join("");

      // Use REST API directly since esm.sh client may not expose auth.admin
      const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
      const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
      const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${serviceRoleKey}`,
          "apikey": serviceRoleKey,
        },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Failed to reset password: ${errBody}`);
      }

      return new Response(JSON.stringify({ success: true, generatedPassword: password }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("admin-users error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
