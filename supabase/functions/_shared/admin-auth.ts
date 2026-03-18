// Shared helper to check admin user role from session
// Used by edge functions that need to block sales from mutating read-only modules

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function requireAdminSession(supabase: any, sessionToken?: string) {
  if (!sessionToken) {
    return { ok: false as const, status: 401, error: "Not authenticated", role: null };
  }

  const tokenHash = await hashPassword(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at, user_email")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) {
    return { ok: false as const, status: 401, error: "Invalid session", role: null };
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

  const role = roleRow?.role || "admin";

  return { ok: true as const, role: role as string, email };
}

/** Returns 403 response if the role is not admin */
export function requireAdminOnly(role: string | null, corsHeaders: Record<string, string>) {
  if (role !== "admin") {
    return new Response(
      JSON.stringify({ error: "Forbidden: admin only" }),
      { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
  return null;
}
