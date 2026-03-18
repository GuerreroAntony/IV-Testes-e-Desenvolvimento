import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Session token hashing — SHA-256 with salt for consistency with existing stored hashes.
// Salt is acceptable here since tokens are already cryptographically random.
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
    const { sessionToken, brand_client_id, email, password, name } = body;

    // Validate admin session using custom auth_sessions
    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Input validation
    if (!brand_client_id || typeof brand_client_id !== 'string') {
      return new Response(JSON.stringify({ error: 'brand_client_id is required and must be a string' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return new Response(JSON.stringify({ error: 'Valid email is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return new Response(JSON.stringify({ error: 'Password must be at least 8 characters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Verify brand_client exists
    const { data: brandClient, error: bcError } = await supabase
      .from('brand_clients')
      .select('id, name')
      .eq('id', brand_client_id)
      .maybeSingle();

    if (bcError || !brandClient) {
      return new Response(JSON.stringify({ error: 'Brand client not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[create-brand-client-user] Admin creating user: ${email} for brand_client: ${brand_client_id}`);

    // 1) Create user in Supabase Auth
    const { data: authData, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name || email.split('@')[0],
        role: 'brand_client'
      }
    });

    if (createError) {
      console.error('[create-brand-client-user] Auth error:', createError);
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userId = authData.user.id;
    console.log(`[create-brand-client-user] User created: ${userId}`);

    // 2) Assign brand_client role
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: userId,
        role: 'brand_client'
      });

    if (roleError) {
      console.error('[create-brand-client-user] Role error:', roleError);
    }

    // 3) Link user to brand_client
    const { error: linkError } = await supabase
      .from('brand_clients')
      .update({ user_id: userId })
      .eq('id', brand_client_id);

    if (linkError) {
      console.error('[create-brand-client-user] Link error:', linkError);
      return new Response(JSON.stringify({ error: linkError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 4) Auto-seed default feature flags — idempotent
    // Agency module is enabled by default for all B2B clients
    const defaultFlags: Array<{ key: string; enabled: boolean }> = [
      { key: 'feature_agency_module', enabled: true },
      { key: 'feature_creative_bank', enabled: false },
      { key: 'feature_brand_guide', enabled: false },
      { key: 'feature_contracts', enabled: false },
      { key: 'feature_briefs', enabled: false },
    ];

    for (const flag of defaultFlags) {
      await supabase
        .from('brand_feature_flags')
        .upsert(
          { brand_client_id, flag_key: flag.key, enabled: flag.enabled },
          { onConflict: 'brand_client_id,flag_key', ignoreDuplicates: true }
        );
    }

    console.log(`[create-brand-client-user] Default feature flags seeded for ${brand_client_id}`);

    // 5) Log to activity_logs
    await supabase.from('activity_logs').insert({
      event_type: 'PersonaGenerated',
      message: `Brand client user created: ${email} for ${brandClient.name}`,
      payload: { 
        brand_client_id, 
        user_id: userId, 
        action: 'brand_client_user_created'
      }
    });

    console.log(`[create-brand-client-user] Successfully created and linked user`);

    return new Response(JSON.stringify({
      success: true,
      user_id: userId,
      email
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[create-brand-client-user] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
