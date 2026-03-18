import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Test client credentials - ONLY FOR DEV/QA
const TEST_CLIENT_EMAIL = 'Teste@influencersvirtuais.com.br';
const TEST_CLIENT_PASSWORD = '123456';
const TEST_CLIENT_NAME = 'Cliente Teste Influencers';

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireAdminSession(supabase: any, sessionToken?: string) {
  if (!sessionToken) return { ok: false as const, status: 401, error: "Not authenticated" };

  const tokenHash = await hashPassword(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) return { ok: false as const, status: 401, error: "Invalid session" };

  await supabase
    .from("auth_sessions")
    .update({ last_seen_at: new Date().toISOString() } as any)
    .eq("id", (session as any).id);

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

    const body = await req.json().catch(() => ({}));
    const { sessionToken } = body;

    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[seed-test-brand-client] Admin creating test client`);

    // Check if test client already exists
    const { data: existingClient } = await supabase
      .from('brand_clients')
      .select('id, user_id')
      .eq('contact_email', TEST_CLIENT_EMAIL)
      .maybeSingle();

    if (existingClient) {
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'Test client already exists',
        email: TEST_CLIENT_EMAIL,
        password: TEST_CLIENT_PASSWORD,
        brand_client_id: existingClient.id
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get BASIC plan
    const { data: basicPlan } = await supabase
      .from('brand_plans')
      .select('id')
      .eq('code', 'BASIC')
      .maybeSingle();

    if (!basicPlan) {
      return new Response(JSON.stringify({ error: 'BASIC plan not found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Create auth user
    const { data: authData, error: createUserError } = await supabase.auth.admin.createUser({
      email: TEST_CLIENT_EMAIL,
      password: TEST_CLIENT_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: TEST_CLIENT_NAME,
        role: 'brand_client'
      }
    });

    if (createUserError) {
      console.error('[seed-test-brand-client] Auth error:', createUserError);
      return new Response(JSON.stringify({ error: createUserError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userId = authData.user.id;

    // Assign brand_client role
    await supabase
      .from('user_roles')
      .insert({ user_id: userId, role: 'brand_client' });

    // Create brand_client
    const { data: brandClient, error: bcError } = await supabase
      .from('brand_clients')
      .insert({
        name: TEST_CLIENT_NAME,
        contact_email: TEST_CLIENT_EMAIL,
        contact_name: 'Suporte Interno',
        status: 'active',
        user_id: userId,
      })
      .select('id')
      .single();

    if (bcError) {
      console.error('[seed-test-brand-client] Brand client error:', bcError);
      return new Response(JSON.stringify({ error: bcError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Create subscription
    const now = new Date();
    const cycleStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const { data: subscription, error: subError } = await supabase
      .from('brand_subscriptions')
      .insert({
        brand_client_id: brandClient.id,
        plan_id: basicPlan.id,
        cycle_start: cycleStart.toISOString().split('T')[0],
        cycle_end: cycleEnd.toISOString().split('T')[0],
        status: 'active',
        renew_day_of_month: 1,
        extra_internal_assets: 5,
      })
      .select('id')
      .single();

    if (subError) {
      console.error('[seed-test-brand-client] Subscription error:', subError);
    }

    // Grant credits
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const credits = [
      { credit_type: 'static_post', delta: 10, reason: 'test_seed_grant' },
      { credit_type: 'video', delta: 2, reason: 'test_seed_grant' },
      { credit_type: 'internal_asset', delta: 15, reason: 'test_seed_grant' },
    ];

    for (const credit of credits) {
      await supabase
        .from('brand_credits_ledger')
        .insert({
          brand_client_id: brandClient.id,
          subscription_id: subscription?.id,
          cycle_key: cycleKey,
          credit_type: credit.credit_type,
          delta: credit.delta,
          reason: credit.reason,
        });
    }

    // Log event
    await supabase.from('activity_logs').insert({
      event_type: 'PersonaGenerated',
      message: `Test brand client seeded: ${TEST_CLIENT_EMAIL}`,
      payload: { 
        brand_client_id: brandClient.id, 
        user_id: userId,
        action: 'test_brand_client_seeded'
      }
    });

    console.log(`[seed-test-brand-client] Successfully created test client`);

    return new Response(JSON.stringify({
      success: true,
      message: 'Test client created successfully',
      email: TEST_CLIENT_EMAIL,
      password: TEST_CLIENT_PASSWORD,
      brand_client_id: brandClient.id
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[seed-test-brand-client] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
