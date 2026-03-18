import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Validate caller is the brand client
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { subscription_id } = await req.json();

    if (!subscription_id) {
      return new Response(JSON.stringify({ error: 'subscription_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get subscription and verify ownership
    const { data: subscription, error: subError } = await supabase
      .from('brand_subscriptions')
      .select(`
        id, brand_client_id, plan_id, status,
        agreed_monthly_price, revenue_share_percent,
        brand_clients!inner(id, user_id),
        brand_plans(included_static_posts, monthly_stories, included_videos, included_internal_campaign_assets, monthly_price_brl)
      `)
      .eq('id', subscription_id)
      .single();

    if (subError || !subscription) {
      console.error('[simulate-payment-success] Subscription not found:', subError);
      return new Response(JSON.stringify({ error: 'Subscription not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Verify user owns this subscription
    const brandClient = subscription.brand_clients as any;
    if (brandClient.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[simulate-payment-success] Processing payment for subscription ${subscription_id}`);

    const now = new Date();
    const cycleStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());

    // Update subscription
    const { error: updateError } = await supabase
      .from('brand_subscriptions')
      .update({
        status: 'active',
        cycle_start: cycleStart.toISOString().split('T')[0],
        cycle_end: cycleEnd.toISOString().split('T')[0],
        last_payment_at: now.toISOString(),
        updated_at: now.toISOString()
      })
      .eq('id', subscription_id);

    if (updateError) {
      console.error('[simulate-payment-success] Update error:', updateError);
      throw updateError;
    }

    // Update brand_client status
    await supabase
      .from('brand_clients')
      .update({ status: 'active' })
      .eq('id', subscription.brand_client_id);

    // Grant credits for new cycle
    const cycleKey = `${cycleEnd.getFullYear()}-${String(cycleEnd.getMonth() + 1).padStart(2, '0')}`;
    const plan = subscription.brand_plans as any;

    const credits = [
      { credit_type: 'static_post', delta: plan?.included_static_posts || 0, reason: 'payment_cycle_grant' },
      { credit_type: 'video', delta: plan?.included_videos || 0, reason: 'payment_cycle_grant' },
      { credit_type: 'internal_asset', delta: plan?.included_internal_campaign_assets || 0, reason: 'payment_cycle_grant' },
    ];

    for (const credit of credits) {
      if (credit.delta > 0) {
        await supabase
          .from('brand_credits_ledger')
          .insert({
            brand_client_id: subscription.brand_client_id,
            subscription_id: subscription_id,
            cycle_key: cycleKey,
            credit_type: credit.credit_type,
            delta: credit.delta,
            reason: credit.reason,
          });
      }
    }

    // Log event
    await supabase.from('activity_logs').insert({
      event_type: 'PersonaGenerated',
      message: `Mock payment processed for subscription ${subscription_id}`,
      payload: { 
        subscription_id,
        brand_client_id: subscription.brand_client_id,
        cycle_key: cycleKey,
        action: 'mock_payment_success'
      }
    });

    console.log(`[simulate-payment-success] Payment successful, credits granted for cycle ${cycleKey}`);

    return new Response(JSON.stringify({
      success: true,
      message: 'Pagamento simulado com sucesso!',
      new_cycle_end: cycleEnd.toISOString().split('T')[0],
      credits_granted: credits
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[simulate-payment-success] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
