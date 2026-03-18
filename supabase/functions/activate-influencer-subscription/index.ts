import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Activate or renew an influencer subscription
 * Sets status to active, resets cycle, grants credits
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

    const { 
      influencer_id, 
      plan_id, 
      brand_client_id,
      agreed_monthly_price,
      is_manual_payment,
      start_date // optional - defaults to now
    } = await req.json();

    if (!influencer_id || !plan_id) {
      return new Response(
        JSON.stringify({ error: 'influencer_id and plan_id are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Get plan details for weekly limits
    const { data: plan, error: planError } = await supabase
      .from('brand_plans')
      .select('*')
      .eq('id', plan_id)
      .single();

    if (planError || !plan) {
      return new Response(
        JSON.stringify({ error: 'Plan not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Calculate cycle dates
    const today = start_date ? new Date(start_date) : new Date();
    const cycleStart = today.toISOString().split('T')[0];
    const cycleEnd = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Calculate weekly limits from monthly totals
    const weeklyPostsLimit = plan.weekly_posts || Math.ceil((plan.included_static_posts || 0) / 4);
    const weeklyStoriesLimit = plan.weekly_stories || Math.ceil((plan.monthly_stories || 0) / 4);
    const weeklyVideosLimit = plan.weekly_videos || Math.ceil((plan.included_videos || 0) / 4);

    // 3. Upsert subscription
    const { data: subscription, error: subError } = await supabase
      .from('influencer_subscriptions')
      .upsert({
        influencer_id,
        plan_id,
        brand_client_id: brand_client_id || null,
        agreed_monthly_price: agreed_monthly_price ?? plan.monthly_price_brl,
        cycle_start: cycleStart,
        cycle_end: cycleEnd,
        weekly_posts_limit: weeklyPostsLimit || 3,
        weekly_stories_limit: weeklyStoriesLimit || 5,
        weekly_videos_limit: weeklyVideosLimit || 2,
        status: 'active',
        is_manual_payment: is_manual_payment !== false,
        last_payment_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'influencer_id'
      })
      .select()
      .single();

    if (subError) {
      console.error('Error upserting subscription:', subError);
      return new Response(
        JSON.stringify({ error: subError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Grant credits for the new cycle WITH CONTROLLED RESET
    const cycleKey = cycleStart.substring(0, 7);
    
    // First, zero out any existing credits for this cycle (reset controlado)
    // This prevents accumulation when changing plans
    const creditTypes = ['static_post', 'story', 'video'];
    
    for (const creditType of creditTypes) {
      // Get current balance
      const { data: currentCredits } = await supabase
        .from('influencer_credits_ledger')
        .select('delta')
        .eq('influencer_id', influencer_id)
        .eq('cycle_key', cycleKey)
        .eq('credit_type', creditType);
      
      const currentBalance = currentCredits?.reduce((sum, c) => sum + (c.delta || 0), 0) || 0;
      
      if (currentBalance !== 0) {
        // Insert a reset entry to zero out
        await supabase
          .from('influencer_credits_ledger')
          .insert({
            influencer_id,
            subscription_id: subscription.id,
            credit_type: creditType,
            delta: -currentBalance,
            cycle_key: cycleKey,
            reason: `Reset por troca de plano`,
            origin: 'plan_reset'
          });
      }
    }

    // Now grant the exact credits from the new plan
    const creditsToGrant: { type: string; amount: number }[] = [];

    // Official plan distribution (exact numbers):
    // Starter Foto: 12 posts, 12 stories, 0 videos
    // Growth Foto: 20 posts, 20 stories, 0 videos
    // Pro Foto: 30 posts, 30 stories, 0 videos
    // Starter Video: 0 posts, 0 stories, 10 videos
    // Growth Video: 0 posts, 0 stories, 20 videos
    // Pro Video: 0 posts, 0 stories, 30 videos
    // Full packages sum both types

    const postsToGrant = plan.included_static_posts || 0;
    const storiesToGrant = plan.monthly_stories || 0;
    const videosToGrant = plan.included_videos || 0;

    if (postsToGrant > 0) {
      creditsToGrant.push({ type: 'static_post', amount: postsToGrant });
    }
    if (storiesToGrant > 0) {
      creditsToGrant.push({ type: 'story', amount: storiesToGrant });
    }
    if (videosToGrant > 0) {
      creditsToGrant.push({ type: 'video', amount: videosToGrant });
    }

    // NOTE: internal_asset credits are per CLIENT, not per influencer
    // They should NOT be added to influencer_credits_ledger
    // Admin grants them via brand_credits_ledger instead

    const ledgerEntries = creditsToGrant.map(credit => ({
      influencer_id,
      subscription_id: subscription.id,
      credit_type: credit.type,
      delta: credit.amount,
      cycle_key: cycleKey,
      reason: `Ativação do plano ${plan.name}`,
      origin: 'plan_grant'
    }));

    if (ledgerEntries.length > 0) {
      const { error: ledgerError } = await supabase
        .from('influencer_credits_ledger')
        .insert(ledgerEntries);

      if (ledgerError) {
        console.error('Error granting credits:', ledgerError);
      }
    }

    console.log(`[activate-influencer-subscription] Granted credits for ${influencer_id}:`, {
      posts: postsToGrant,
      stories: storiesToGrant,
      videos: videosToGrant,
      cycle: cycleKey
    });

    // 5. Generate content schedule for current month
    // This creates daily slots based on plan distribution
    try {
      const scheduleResponse = await fetch(
        `${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-content-schedule`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`
          },
          body: JSON.stringify({ influencer_id, month_offset: 0 })
        }
      );
      const scheduleResult = await scheduleResponse.json();
      console.log('Schedule generation result:', scheduleResult);
    } catch (scheduleError) {
      console.error('Error generating schedule (non-blocking):', scheduleError);
    }

    // Also keep legacy weekly slots for backward compatibility
    const isoWeekKey = getISOWeekKey(today);
    await supabase
      .from('influencer_weekly_slots')
      .upsert({
        influencer_id,
        week_key: isoWeekKey,
        posts_limit: weeklyPostsLimit || 3,
        posts_used: 0,
        stories_limit: weeklyStoriesLimit || 5,
        stories_used: 0,
        videos_limit: weeklyVideosLimit || 2,
        videos_used: 0,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'influencer_id,week_key'
      });

    // 6. Update influencer subscription status field (legacy support)
    await supabase
      .from('influencers')
      .update({ 
        subscription_status: 'active',
        subscription_valid_until: cycleEnd
      })
      .eq('id', influencer_id);

    // Build balance summary (per influencer, NOT internal_asset which is per client)
    const balanceSummary = {
      static_post: plan.included_static_posts || 0,
      story: plan.monthly_stories || 0,
      video: plan.included_videos || 0
    };

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Assinatura ativada com sucesso',
        subscription: {
          id: subscription.id,
          plan_id: plan.id,
          plan_name: plan.name,
          cycle_start: cycleStart,
          cycle_end: cycleEnd,
          weekly_limits: {
            posts: weeklyPostsLimit,
            stories: weeklyStoriesLimit,
            videos: weeklyVideosLimit
          }
        },
        credits_granted: creditsToGrant,
        balance_summary: balanceSummary
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error activating subscription:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

// Helper to get ISO week key
function getISOWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-${weekNo.toString().padStart(2, '0')}`;
}