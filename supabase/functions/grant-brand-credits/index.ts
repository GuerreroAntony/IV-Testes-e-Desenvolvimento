import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdminSession } from "../_shared/admin-auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-token',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const { subscription_id, action, sessionToken } = await req.json();

    // Validate admin session token
    const session = await requireAdminSession(supabase, sessionToken);
    if (!session.ok) {
      return new Response(JSON.stringify({ error: session.error }), {
        status: session.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Input validation
    if (!subscription_id || typeof subscription_id !== 'string') {
      return new Response(JSON.stringify({ error: 'subscription_id is required and must be a string' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[grant-brand-credits] Admin ${session.email} processing subscription: ${subscription_id}, action: ${action}`);

    // 1) Get subscription with plan details
    const { data: subscription, error: subError } = await supabase
      .from('brand_subscriptions')
      .select(`
        *,
        brand_plans (
          included_static_posts,
          included_videos,
          included_internal_campaign_assets,
          monthly_stories
        )
      `)
      .eq('id', subscription_id)
      .single();

    if (subError || !subscription) {
      console.error('[grant-brand-credits] Subscription error:', subError);
      return new Response(JSON.stringify({ error: 'Subscription not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const plan = subscription.brand_plans;
    // Use current date for cycle_key to match frontend reading logic
    const now = new Date();
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    console.log(`[grant-brand-credits] Cycle key: ${cycleKey}, Plan:`, plan);

    // 2) Check if credits already granted for this cycle
    const { data: existingCredits } = await supabase
      .from('brand_credits_ledger')
      .select('id')
      .eq('subscription_id', subscription_id)
      .eq('cycle_key', cycleKey)
      .eq('reason', 'cycle_grant')
      .limit(1);

    if (existingCredits && existingCredits.length > 0 && action !== 'force') {
      console.log('[grant-brand-credits] Credits already granted for this cycle');
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'Credits already granted for this cycle' 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 3) Insert credit grants
    const creditsToGrant = [
      {
        brand_client_id: subscription.brand_client_id,
        subscription_id: subscription.id,
        cycle_key: cycleKey,
        credit_type: 'static_post',
        delta: plan.included_static_posts,
        reason: 'cycle_grant'
      },
      {
        brand_client_id: subscription.brand_client_id,
        subscription_id: subscription.id,
        cycle_key: cycleKey,
        credit_type: 'story',
        delta: plan.monthly_stories || 0,
        reason: 'cycle_grant'
      },
      {
        brand_client_id: subscription.brand_client_id,
        subscription_id: subscription.id,
        cycle_key: cycleKey,
        credit_type: 'video',
        delta: plan.included_videos,
        reason: 'cycle_grant'
      },
      {
        brand_client_id: subscription.brand_client_id,
        subscription_id: subscription.id,
        cycle_key: cycleKey,
        credit_type: 'internal_asset',
        delta: plan.included_internal_campaign_assets + (subscription.extra_internal_assets || 0),
        reason: 'cycle_grant'
      }
    ].filter(c => c.delta > 0);

    const { error: insertError } = await supabase
      .from('brand_credits_ledger')
      .insert(creditsToGrant);

    if (insertError) {
      console.error('[grant-brand-credits] Insert error:', insertError);
      return new Response(JSON.stringify({ error: insertError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 4) Also grant influencer-level credits for all linked influencers
    const { data: linkedInfluencers } = await supabase
      .from('influencer_clients')
      .select('influencer_id')
      .eq('client_id', subscription.brand_client_id);

    let influencerCreditsGranted = 0;

    if (linkedInfluencers && linkedInfluencers.length > 0) {
      for (const link of linkedInfluencers) {
        // Check if influencer has their own subscription
        const { data: infSub } = await supabase
          .from('influencer_subscriptions')
          .select('id, plan_id')
          .eq('influencer_id', link.influencer_id)
          .eq('status', 'active')
          .maybeSingle();

        // Determine which subscription/plan to use for credits
        let infSubId = infSub?.id || null;
        
        // Check if credits already exist for this influencer this cycle
        const { data: existingInfCredits } = await supabase
          .from('influencer_credits_ledger')
          .select('id')
          .eq('influencer_id', link.influencer_id)
          .eq('cycle_key', cycleKey)
          .eq('origin', 'plan_grant')
          .limit(1);

        if (existingInfCredits && existingInfCredits.length > 0 && action !== 'force') {
          console.log(`[grant-brand-credits] Influencer ${link.influencer_id} already has credits for cycle ${cycleKey}`);
          continue;
        }

        // Grant credits from the brand plan to the influencer
        const infCredits: any[] = [];

        if (plan.included_static_posts > 0) {
          infCredits.push({
            influencer_id: link.influencer_id,
            subscription_id: infSubId,
            credit_type: 'static_post',
            delta: plan.included_static_posts,
            cycle_key: cycleKey,
            reason: `Créditos do plano (via cliente)`,
            origin: 'plan_grant',
          });
        }

        if (plan.included_videos > 0) {
          infCredits.push({
            influencer_id: link.influencer_id,
            subscription_id: infSubId,
            credit_type: 'video',
            delta: plan.included_videos,
            cycle_key: cycleKey,
            reason: `Créditos do plano (via cliente)`,
            origin: 'plan_grant',
          });
        }

        if (plan.monthly_stories && plan.monthly_stories > 0) {
          infCredits.push({
            influencer_id: link.influencer_id,
            subscription_id: infSubId,
            credit_type: 'story',
            delta: plan.monthly_stories,
            cycle_key: cycleKey,
            reason: `Créditos do plano (via cliente)`,
            origin: 'plan_grant',
          });
        }

        if (infCredits.length > 0) {
          const { error: infInsertError } = await supabase
            .from('influencer_credits_ledger')
            .insert(infCredits);

          if (infInsertError) {
            console.error(`[grant-brand-credits] Error granting influencer credits for ${link.influencer_id}:`, infInsertError);
          } else {
            influencerCreditsGranted++;
          }
        }
      }
    }

    console.log(`[grant-brand-credits] Granted ${creditsToGrant.length} brand credit types + ${influencerCreditsGranted} influencer(s) for cycle ${cycleKey}`);

    // 5) Log the action
    await supabase.from('activity_logs').insert({
      event_type: 'PersonaGenerated',
      message: `Credits granted for subscription ${subscription_id}`,
      payload: { 
        subscription_id, 
        cycle_key: cycleKey, 
        credits_granted: creditsToGrant.length,
        influencers_credited: influencerCreditsGranted,
        granted_by: session.email,
        action: 'brand_credits_granted'
      }
    });

    return new Response(JSON.stringify({
      success: true,
      cycle_key: cycleKey,
      credits_granted: creditsToGrant,
      influencers_credited: influencerCreditsGranted
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[grant-brand-credits] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
