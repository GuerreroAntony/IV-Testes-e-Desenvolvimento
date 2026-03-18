import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Backfill content_usage_events for existing content in the current cycle.
 * Step 1: Create shadow events for items already debited in influencer_credits_ledger
 * Step 2: Debit items that have no events yet (using idempotent debit_content_delivery)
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

    const { dry_run = false } = await req.json().catch(() => ({}));

    // Get all active subscriptions
    const { data: subs } = await supabase
      .from('influencer_subscriptions')
      .select('id, influencer_id, cycle_start, cycle_end')
      .eq('status', 'active');

    if (!subs || subs.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No active subscriptions', processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const shadowResults: any[] = [];
    const debitResults: any[] = [];

    for (const sub of subs) {
      const cycleKey = sub.cycle_start.substring(0, 7);

      // Step 1: Find existing debits in influencer_credits_ledger that reference content_items
      const { data: existingDebits } = await supabase
        .from('influencer_credits_ledger')
        .select('id, ref_id, credit_type, influencer_id')
        .eq('influencer_id', sub.influencer_id)
        .eq('cycle_key', cycleKey)
        .eq('ref_table', 'content_items')
        .lt('delta', 0);

      // Get client_id
      const { data: clientLink } = await supabase
        .from('influencer_clients')
        .select('client_id')
        .eq('influencer_id', sub.influencer_id)
        .limit(1)
        .maybeSingle();

      // Create shadow events for existing debits (prevents double-debit)
      if (existingDebits && existingDebits.length > 0) {
        for (const debit of existingDebits) {
          if (!debit.ref_id) continue;

          if (dry_run) {
            shadowResults.push({
              action: 'would_create_shadow',
              content_id: debit.ref_id,
              credit_type: debit.credit_type,
            });
            continue;
          }

          // Insert shadow event (idempotent via unique constraint)
          const { error } = await supabase
            .from('content_usage_events')
            .insert({
              client_id: clientLink?.client_id || null,
              influencer_id: sub.influencer_id,
              content_id: debit.ref_id,
              content_type: debit.credit_type,
              subscription_id: sub.id,
              cycle_key: cycleKey,
              event_type: 'delivered',
              source: 'shadow_existing_debit',
            })
            .select('id')
            .maybeSingle();

          shadowResults.push({
            content_id: debit.ref_id,
            shadow: error ? (error.code === '23505' ? 'already_exists' : error.message) : 'created',
          });
        }
      }

      // Step 2: Find all content items in this cycle that DON'T have events yet
      const { data: items } = await supabase
        .from('content_items')
        .select('id, type, influencer_id')
        .eq('influencer_id', sub.influencer_id)
        .gte('created_at', sub.cycle_start)
        .lte('created_at', sub.cycle_end)
        .in('type', ['FeedPost', 'Story', 'VideoShort']);

      if (!items || items.length === 0) continue;

      // Check which ones already have events
      const { data: existingEvents } = await supabase
        .from('content_usage_events')
        .select('content_id')
        .eq('influencer_id', sub.influencer_id)
        .eq('cycle_key', cycleKey)
        .eq('event_type', 'delivered');

      const existingContentIds = new Set((existingEvents || []).map(e => e.content_id));
      const missingItems = items.filter(i => !existingContentIds.has(i.id));

      for (const item of missingItems) {
        if (dry_run) {
          debitResults.push({
            action: 'would_debit',
            content_id: item.id,
            type: item.type,
            influencer_id: item.influencer_id,
          });
          continue;
        }

        const { data: debitResult, error: debitError } = await supabase
          .rpc('debit_content_delivery', {
            _content_id: item.id,
            _influencer_id: item.influencer_id,
            _content_type: item.type,
            _source: 'backfill',
            _client_id: clientLink?.client_id || null,
          });

        debitResults.push({
          content_id: item.id,
          type: item.type,
          result: debitError ? { error: debitError.message } : debitResult,
        });
      }
    }

    const newDebits = debitResults.filter((r: any) => r.result?.success === true).length;
    const skippedDebits = debitResults.filter((r: any) => r.result?.reason === 'ALREADY_DEBITED').length;

    return new Response(
      JSON.stringify({
        message: dry_run ? 'Dry run complete' : 'Backfill complete',
        shadow_events: shadowResults.length,
        shadow_details: shadowResults,
        new_debits: newDebits,
        skipped_already_debited: skippedDebits,
        total_missing_items: debitResults.length,
        debit_details: debitResults,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Backfill error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
