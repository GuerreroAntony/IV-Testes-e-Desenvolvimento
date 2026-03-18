import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Grant credits to an influencer based on their plan
 * Called when: subscription activated, cycle renewed, manual grant
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { influencer_id, subscription_id, reason, origin } = await req.json();

    if (!influencer_id) {
      return new Response(
        JSON.stringify({ error: 'influencer_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Get subscription with plan details
    let query = supabase
      .from('influencer_subscriptions')
      .select(`
        *,
        brand_plans (
          id, code, name,
          included_static_posts, included_videos, monthly_stories,
          weekly_posts, weekly_stories, weekly_videos
        )
      `)
      .eq('influencer_id', influencer_id);

    if (subscription_id) {
      query = query.eq('id', subscription_id);
    } else {
      query = query.eq('status', 'active');
    }

    const { data: subscription, error: subError } = await query.single();

    if (subError || !subscription) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'NO_SUBSCRIPTION',
          message: 'Influenciador não possui assinatura' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const plan = subscription.brand_plans;
    if (!plan) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'NO_PLAN',
          message: 'Assinatura sem plano vinculado' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const cycleKey = subscription.cycle_start.substring(0, 7);
    const grantReason = reason || `Créditos do plano ${plan.name}`;
    const grantOrigin = origin || 'plan_grant';

    const creditsToGrant: { type: string; amount: number }[] = [];

    // Static posts
    if (plan.included_static_posts > 0) {
      creditsToGrant.push({ type: 'static_post', amount: plan.included_static_posts });
    }

    // Videos
    if (plan.included_videos > 0) {
      creditsToGrant.push({ type: 'video', amount: plan.included_videos });
    }

    // Stories
    if (plan.monthly_stories > 0) {
      creditsToGrant.push({ type: 'story', amount: plan.monthly_stories });
    }

    // 2. Insert credit grants
    const ledgerEntries = creditsToGrant.map(credit => ({
      influencer_id,
      subscription_id: subscription.id,
      credit_type: credit.type,
      delta: credit.amount,
      cycle_key: cycleKey,
      reason: grantReason,
      origin: grantOrigin
    }));

    const { error: ledgerError } = await supabase
      .from('influencer_credits_ledger')
      .insert(ledgerEntries);

    if (ledgerError) {
      console.error('Error granting credits:', ledgerError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'LEDGER_ERROR',
          message: ledgerError.message 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Créditos concedidos com sucesso',
        cycle_key: cycleKey,
        credits_granted: creditsToGrant,
        total_entries: ledgerEntries.length
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error granting credits:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
