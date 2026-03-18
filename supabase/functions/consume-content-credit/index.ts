import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Consume a credit and weekly slot when content is generated
 * Called by Content Factory after successful generation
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

    const { influencer_id, content_type, content_item_id } = await req.json();

    if (!influencer_id || !content_type) {
      return new Response(
        JSON.stringify({ error: 'influencer_id and content_type are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Get active subscription
    const { data: subscription, error: subError } = await supabase
      .from('influencer_subscriptions')
      .select('id, cycle_start')
      .eq('influencer_id', influencer_id)
      .eq('status', 'active')
      .single();

    if (subError || !subscription) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'NO_ACTIVE_SUBSCRIPTION',
          message: 'Influenciador não possui plano ativo' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Get client_id for this influencer (N:N junction)
    const { data: clientLink } = await supabase
      .from('influencer_clients')
      .select('client_id')
      .eq('influencer_id', influencer_id)
      .limit(1)
      .maybeSingle();

    // 3. Use centralized idempotent debit function
    const { data: debitResult, error: debitError } = await supabase
      .rpc('debit_content_delivery', {
        _content_id: content_item_id || crypto.randomUUID(),
        _influencer_id: influencer_id,
        _content_type: content_type,
        _source: 'consume_content_credit',
        _client_id: clientLink?.client_id || null
      });

    if (debitError) {
      console.error('Error in debit_content_delivery:', debitError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'DEBIT_ERROR',
          message: debitError.message 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const result = debitResult as any;

    // 4. Consume weekly slot (separate mechanism)
    const { data: slotConsumed } = await supabase
      .rpc('consume_weekly_slot', {
        _influencer_id: influencer_id,
        _content_type: content_type
      });

    // 5. Get updated balance
    const creditTypeMap: Record<string, string> = {
      'FeedPost': 'static_post',
      'Story': 'story',
      'VideoShort': 'video'
    };
    const creditType = creditTypeMap[content_type] || 'static_post';
    const cycleKey = subscription.cycle_start.substring(0, 7);

    const { data: newBalance } = await supabase
      .rpc('get_influencer_credit_balance', {
        _influencer_id: influencer_id,
        _credit_type: creditType,
        _cycle_key: cycleKey
      });

    return new Response(
      JSON.stringify({
        success: result?.success ?? false,
        message: result?.success ? 'Crédito consumido com sucesso' : (result?.message || 'Já contabilizado'),
        credit_type: result?.credit_type || creditType,
        new_balance: newBalance || 0,
        weekly_slot_consumed: slotConsumed,
        debit_reason: result?.reason
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error consuming credit:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
