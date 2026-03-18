import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Grant bonus credits to an influencer
 * Used by admin to add extra posts/stories/videos/campaigns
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
      credit_type,
      amount,
      reason 
    } = await req.json();

    // Validate inputs
    if (!influencer_id || !credit_type || !amount) {
      return new Response(
        JSON.stringify({ error: 'influencer_id, credit_type, and amount are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validTypes = ['static_post', 'story', 'video', 'internal_asset'];
    if (!validTypes.includes(credit_type)) {
      return new Response(
        JSON.stringify({ error: `Invalid credit_type. Must be one of: ${validTypes.join(', ')}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (amount <= 0) {
      return new Response(
        JSON.stringify({ error: 'Amount must be positive' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get influencer to verify exists
    const { data: influencer, error: infError } = await supabase
      .from('influencers')
      .select('id, name, brand_client_id')
      .eq('id', influencer_id)
      .single();

    if (infError || !influencer) {
      return new Response(
        JSON.stringify({ error: 'Influencer not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get current subscription if any
    const { data: subscription } = await supabase
      .from('influencer_subscriptions')
      .select('id')
      .eq('influencer_id', influencer_id)
      .maybeSingle();

    const cycleKey = new Date().toISOString().substring(0, 7);

    // IMPORTANT: internal_asset goes to CLIENT (brand_credits_ledger), not influencer
    if (credit_type === 'internal_asset') {
      if (!influencer.brand_client_id) {
        return new Response(
          JSON.stringify({ error: 'Influencer is not linked to a brand client' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get current client balance for reference
      const { data: existingCredits } = await supabase
        .from('brand_credits_ledger')
        .select('delta')
        .eq('brand_client_id', influencer.brand_client_id)
        .eq('cycle_key', cycleKey)
        .eq('credit_type', 'internal_asset');

      const currentBalance = existingCredits?.reduce((sum, c) => sum + (c.delta || 0), 0) || 0;

      // Insert into CLIENT ledger
      const { error: insertError } = await supabase
        .from('brand_credits_ledger')
        .insert({
          brand_client_id: influencer.brand_client_id,
          credit_type: 'internal_asset',
          delta: amount,
          cycle_key: cycleKey,
          reason: reason || `Bônus admin: +${amount} campanhas internas`
        });

      if (insertError) {
        return new Response(
          JSON.stringify({ error: 'Failed to grant bonus', details: insertError }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          influencer_id,
          influencer_name: influencer.name,
          brand_client_id: influencer.brand_client_id,
          credit_type,
          amount_granted: amount,
          balance_before: currentBalance,
          balance_after: currentBalance + amount,
          message: `Bônus de ${amount} campanhas internas concedido ao cliente`
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // For other credit types (static_post, story, video): use influencer ledger
    const { data: existingCredits } = await supabase
      .from('influencer_credits_ledger')
      .select('delta')
      .eq('influencer_id', influencer_id)
      .eq('cycle_key', cycleKey)
      .eq('credit_type', credit_type);

    const currentBalance = existingCredits?.reduce((sum, c) => sum + (c.delta || 0), 0) || 0;

    // Insert bonus credit
    const { error: insertError } = await supabase
      .from('influencer_credits_ledger')
      .insert({
        influencer_id,
        subscription_id: subscription?.id || null,
        credit_type,
        delta: amount,
        cycle_key: cycleKey,
        reason: reason || `Bônus admin: +${amount} ${credit_type}`,
        origin: 'admin_bonus'
      });

    if (insertError) {
      return new Response(
        JSON.stringify({ error: 'Failed to grant bonus', details: insertError }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log activity
    await supabase
      .from('activity_logs')
      .insert({
        influencer_id,
        event_type: 'credits_granted',
        message: `Bônus concedido: +${amount} ${credit_type}`,
        payload: {
          credit_type,
          amount,
          reason,
          balance_before: currentBalance,
          balance_after: currentBalance + amount
        }
      });

    return new Response(
      JSON.stringify({
        success: true,
        influencer_id,
        influencer_name: influencer.name,
        credit_type,
        amount_granted: amount,
        balance_before: currentBalance,
        balance_after: currentBalance + amount,
        message: `Bônus de ${amount} ${credit_type} concedido com sucesso`
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error granting bonus:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
