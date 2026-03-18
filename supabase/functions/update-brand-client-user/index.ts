import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function hashSessionToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireAdminSession(supabase: any, sessionToken?: string) {
  if (!sessionToken) return { ok: false as const, status: 401, error: "Not authenticated" };

  const tokenHash = await hashSessionToken(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) return { ok: false as const, status: 401, error: "Invalid session" };

  await supabase
    .from("auth_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", session.id);

  return { ok: true as const };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const body = await req.json();
    const { sessionToken, brand_client_id, new_email, new_password } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!brand_client_id) {
      return new Response(JSON.stringify({ error: 'brand_client_id is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!new_email && !new_password) {
      return new Response(JSON.stringify({ error: 'Provide new_email and/or new_password' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (new_email && (!new_email.includes('@') || new_email.length < 5)) {
      return new Response(JSON.stringify({ error: 'Invalid email' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (new_password && new_password.length < 8) {
      return new Response(JSON.stringify({ error: 'Password must be at least 8 characters' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get user_id from brand_client
    const { data: bc, error: bcError } = await supabase
      .from('brand_clients')
      .select('id, user_id, name')
      .eq('id', brand_client_id)
      .maybeSingle();

    if (bcError || !bc) {
      return new Response(JSON.stringify({ error: 'Brand client not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!bc.user_id) {
      return new Response(JSON.stringify({ error: 'Brand client has no user account' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[update-brand-client-user] Updating user ${bc.user_id} for brand ${brand_client_id}`);

    // Build update payload
    const updatePayload: Record<string, any> = {};
    if (new_email) updatePayload.email = new_email;
    if (new_password) updatePayload.password = new_password;

    const { error: updateError } = await supabase.auth.admin.updateUserById(bc.user_id, updatePayload);

    if (updateError) {
      console.error('[update-brand-client-user] Auth update error:', updateError);
      const msg = updateError.message || 'Error updating user';
      // Detect duplicate email
      const isDuplicate = msg.includes('duplicate') || msg.includes('unique constraint') || updateError.code === 'unexpected_failure';
      const userMessage = isDuplicate && new_email
        ? `O email "${new_email}" já está em uso por outro usuário.`
        : msg;
      return new Response(JSON.stringify({ error: userMessage }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // If email changed, also update contact_email on brand_clients
    if (new_email) {
      await supabase
        .from('brand_clients')
        .update({ contact_email: new_email })
        .eq('id', brand_client_id);
    }

    // Log activity
    await supabase.from('activity_logs').insert({
      event_type: 'PersonaGenerated',
      message: `Brand client credentials updated for ${bc.name}: ${new_email ? 'email' : ''}${new_email && new_password ? ' + ' : ''}${new_password ? 'password' : ''}`,
      payload: { brand_client_id, user_id: bc.user_id, action: 'credentials_updated' }
    });

    console.log(`[update-brand-client-user] Successfully updated credentials`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[update-brand-client-user] Error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
