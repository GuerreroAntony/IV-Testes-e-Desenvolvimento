import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, password, brand_id, can_view_active, can_view_ended } = await req.json();

    if (!email || !password || !brand_id) {
      return new Response(JSON.stringify({ error: 'Email, password and brand_id are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[create-brand-user] Creating user: ${email} for brand: ${brand_id}`);

    // Use service role to create user
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (authError) {
      console.error('[create-brand-user] Auth error:', authError);
      return new Response(JSON.stringify({ error: authError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userId = authData.user.id;
    console.log(`[create-brand-user] User created: ${userId}`);

    // Assign brand_viewer role
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: userId,
        role: 'brand_viewer'
      });

    if (roleError) {
      console.error('[create-brand-user] Role error:', roleError);
      // Continue anyway, we can fix the role later
    }

    // Link user to brand
    const { error: brandUserError } = await supabase
      .from('brand_users')
      .insert({
        user_id: userId,
        brand_id,
        can_view_active: can_view_active ?? true,
        can_view_ended: can_view_ended ?? true,
        invited_by: 'admin'
      });

    if (brandUserError) {
      console.error('[create-brand-user] Brand user error:', brandUserError);
      return new Response(JSON.stringify({ error: brandUserError.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[create-brand-user] Successfully created brand user`);

    return new Response(JSON.stringify({
      success: true,
      user_id: userId,
      email
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[create-brand-user] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
