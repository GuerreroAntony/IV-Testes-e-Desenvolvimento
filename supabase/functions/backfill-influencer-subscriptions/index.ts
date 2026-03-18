import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Backfill influencer subscriptions for existing brand clients
 * For each brand_client with influencers but no influencer_subscriptions,
 * create subscriptions using the client's current plan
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

    const { brand_client_id, dry_run = false } = await req.json();

    // Results accumulator
    const results: {
      processed: number;
      created: number;
      skipped: number;
      errors: string[];
      details: any[];
    } = {
      processed: 0,
      created: 0,
      skipped: 0,
      errors: [],
      details: []
    };

    // Build query for brand clients
    let clientsQuery = supabase
      .from('brand_clients')
      .select(`
        id, name,
        brand_subscriptions (
          id, plan_id, cycle_start, cycle_end, status, agreed_monthly_price,
          brand_plans (
            id, name, code, monthly_price_brl,
            included_static_posts, included_videos, monthly_stories,
            weekly_posts, weekly_stories, weekly_videos,
            included_internal_campaign_assets
          )
        )
      `)
      .eq('status', 'active');

    if (brand_client_id) {
      clientsQuery = clientsQuery.eq('id', brand_client_id);
    }

    const { data: clients, error: clientsError } = await clientsQuery;

    if (clientsError) {
      throw new Error(`Error fetching clients: ${clientsError.message}`);
    }

    for (const client of clients || []) {
      results.processed++;

      // Skip if no subscription
      const clientSub = client.brand_subscriptions?.[0];
      if (!clientSub || !clientSub.brand_plans) {
        results.skipped++;
        results.details.push({
          client_id: client.id,
          client_name: client.name,
          status: 'skipped',
          reason: 'No active subscription'
        });
        continue;
      }

      // brand_plans comes as an object from single relation, not array
      const plan = clientSub.brand_plans as any;

      // Get influencers for this client
      const { data: influencers, error: infError } = await supabase
        .from('influencers')
        .select('id, name, handle')
        .eq('brand_client_id', client.id);

      if (infError || !influencers || influencers.length === 0) {
        results.skipped++;
        results.details.push({
          client_id: client.id,
          client_name: client.name,
          status: 'skipped',
          reason: 'No influencers linked'
        });
        continue;
      }

      // Process each influencer
      for (const influencer of influencers) {
        // Check if subscription already exists
        const { data: existingSub } = await supabase
          .from('influencer_subscriptions')
          .select('id')
          .eq('influencer_id', influencer.id)
          .maybeSingle();

        if (existingSub) {
          results.details.push({
            client_id: client.id,
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            status: 'exists',
            reason: 'Subscription already exists'
          });
          continue;
        }

        if (dry_run) {
          results.details.push({
            client_id: client.id,
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            status: 'would_create',
            plan_name: plan.name
          });
          results.created++;
          continue;
        }

        // Create subscription for this influencer
        const today = new Date();
        const cycleStart = clientSub.cycle_start || today.toISOString().split('T')[0];
        const cycleEnd = clientSub.cycle_end || new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const cycleKey = cycleStart.substring(0, 7);

        // Calculate weekly limits
        const weeklyPostsLimit = plan.weekly_posts || Math.ceil((plan.included_static_posts || 0) / 4) || 3;
        const weeklyStoriesLimit = plan.weekly_stories || Math.ceil((plan.monthly_stories || 0) / 4) || 5;
        const weeklyVideosLimit = plan.weekly_videos || Math.ceil((plan.included_videos || 0) / 4) || 2;

        // Insert subscription
        const { data: newSub, error: subError } = await supabase
          .from('influencer_subscriptions')
          .insert({
            influencer_id: influencer.id,
            brand_client_id: client.id,
            plan_id: plan.id,
            agreed_monthly_price: clientSub.agreed_monthly_price ?? plan.monthly_price_brl,
            cycle_start: cycleStart,
            cycle_end: cycleEnd,
            weekly_posts_limit: weeklyPostsLimit,
            weekly_stories_limit: weeklyStoriesLimit,
            weekly_videos_limit: weeklyVideosLimit,
            status: clientSub.status || 'active',
            is_manual_payment: true,
            last_payment_at: new Date().toISOString()
          })
          .select()
          .single();

        if (subError) {
          results.errors.push(`Error creating sub for ${influencer.name}: ${subError.message}`);
          continue;
        }

        // Grant credits
        const creditsToGrant: { type: string; amount: number }[] = [];
        if (plan.included_static_posts > 0) {
          creditsToGrant.push({ type: 'static_post', amount: plan.included_static_posts });
        }
        if (plan.included_videos > 0) {
          creditsToGrant.push({ type: 'video', amount: plan.included_videos });
        }
        if (plan.monthly_stories > 0) {
          creditsToGrant.push({ type: 'story', amount: plan.monthly_stories });
        }
        if (plan.included_internal_campaign_assets > 0) {
          creditsToGrant.push({ type: 'internal_asset', amount: plan.included_internal_campaign_assets });
        }

        const ledgerEntries = creditsToGrant.map(credit => ({
          influencer_id: influencer.id,
          subscription_id: newSub.id,
          credit_type: credit.type,
          delta: credit.amount,
          cycle_key: cycleKey,
          reason: `Backfill: ${plan.name}`,
          origin: 'backfill_grant'
        }));

        if (ledgerEntries.length > 0) {
          await supabase
            .from('influencer_credits_ledger')
            .insert(ledgerEntries);
        }

        // Update influencer legacy fields
        await supabase
          .from('influencers')
          .update({
            subscription_status: 'active',
            subscription_valid_until: cycleEnd
          })
          .eq('id', influencer.id);

        results.created++;
        results.details.push({
          client_id: client.id,
          influencer_id: influencer.id,
          influencer_name: influencer.name,
          status: 'created',
          plan_name: plan.name,
          credits_granted: creditsToGrant
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        dry_run,
        summary: {
          clients_processed: results.processed,
          subscriptions_created: results.created,
          skipped: results.skipped,
          errors: results.errors.length
        },
        details: results.details,
        errors: results.errors
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in backfill:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});