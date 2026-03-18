import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Process a scheduled delivery slot for an influencer
 * - Checks balance
 * - Generates content (or creates placeholder for now)
 * - Deducts from balance
 * - Marks slot as delivered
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
      slot_id,
      force_generate = false,
      dry_run = false 
    } = await req.json();

    // Either slot_id or influencer_id required
    if (!slot_id && !influencer_id) {
      return new Response(
        JSON.stringify({ error: 'Either slot_id or influencer_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Find pending slot
    let slotQuery = supabase
      .from('influencer_content_schedule')
      .select('*')
      .eq('status', 'pending');

    if (slot_id) {
      slotQuery = slotQuery.eq('id', slot_id);
    } else {
      // Get next pending slot for today for this influencer
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      slotQuery = slotQuery
        .eq('influencer_id', influencer_id)
        .gte('scheduled_for', todayStart.toISOString())
        .lte('scheduled_for', todayEnd.toISOString())
        .order('scheduled_for', { ascending: true })
        .limit(1);
    }

    const { data: slots, error: slotError } = await slotQuery;

    if (slotError || !slots || slots.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'No pending slots found for today',
          details: slotError 
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const slot = slots[0];
    const targetInfluencerId = slot.influencer_id;

    // 2. Get influencer details
    const { data: influencer, error: infError } = await supabase
      .from('influencers')
      .select('id, name, handle, brand_client_id, subscription_status')
      .eq('id', targetInfluencerId)
      .single();

    if (infError || !influencer) {
      return new Response(
        JSON.stringify({ error: 'Influencer not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Check subscription status
    if (influencer.subscription_status !== 'active' && !force_generate) {
      // Mark slot as skipped
      if (!dry_run) {
        await supabase
          .from('influencer_content_schedule')
          .update({ 
            status: 'skipped_disabled',
            skip_reason: 'Subscription not active',
            updated_at: new Date().toISOString()
          })
          .eq('id', slot.id);
      }

      return new Response(
        JSON.stringify({ 
          success: false,
          slot_id: slot.id,
          status: 'skipped_disabled',
          reason: 'Subscription not active'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Check balance for this content type
    const cycleKey = new Date().toISOString().substring(0, 7);
    const creditType = mapContentTypeToCredit(slot.content_type);

    const { data: credits } = await supabase
      .from('influencer_credits_ledger')
      .select('delta')
      .eq('influencer_id', targetInfluencerId)
      .eq('cycle_key', cycleKey)
      .eq('credit_type', creditType);

    const balance = credits?.reduce((sum, c) => sum + (c.delta || 0), 0) || 0;

    if (balance <= 0 && !force_generate) {
      // Mark slot as skipped due to no balance
      if (!dry_run) {
        await supabase
          .from('influencer_content_schedule')
          .update({ 
            status: 'skipped_no_balance',
            skip_reason: `No ${creditType} balance remaining`,
            updated_at: new Date().toISOString()
          })
          .eq('id', slot.id);
      }

      return new Response(
        JSON.stringify({ 
          success: false,
          slot_id: slot.id,
          status: 'skipped_no_balance',
          reason: `No ${creditType} balance remaining (current: ${balance})`
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (dry_run) {
      return new Response(
        JSON.stringify({ 
          success: true,
          dry_run: true,
          slot_id: slot.id,
          content_type: slot.content_type,
          credit_type: creditType,
          current_balance: balance,
          would_deduct: 1,
          balance_after: balance - 1
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Mark slot as generating
    await supabase
      .from('influencer_content_schedule')
      .update({ status: 'generating', updated_at: new Date().toISOString() })
      .eq('id', slot.id);

    // 6. Create content item (placeholder for now - real generation would call generate-content)
    const contentType = mapSlotTypeToContentType(slot.content_type);
    const formatType = mapSlotTypeToFormat(slot.content_type);

    const { data: contentItem, error: contentError } = await supabase
      .from('content_items')
      .insert({
        influencer_id: targetInfluencerId,
        type: contentType,
        format_type: formatType,
        status: 'Draft',
        content_source: 'b2b_subscription',
        topic: `Conteúdo agendado - ${slot.content_type}`,
        scheduled_at: slot.scheduled_for,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (contentError) {
      // Revert slot status
      await supabase
        .from('influencer_content_schedule')
        .update({ 
          status: 'failed',
          skip_reason: contentError.message,
          updated_at: new Date().toISOString()
        })
        .eq('id', slot.id);

      return new Response(
        JSON.stringify({ error: 'Failed to create content item', details: contentError }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 7. Deduct from balance
    const { error: deductError } = await supabase
      .from('influencer_credits_ledger')
      .insert({
        influencer_id: targetInfluencerId,
        subscription_id: slot.subscription_id,
        credit_type: creditType,
        delta: -1,
        cycle_key: cycleKey,
        reason: `Entrega automática: ${slot.content_type}`,
        ref_table: 'content_items',
        ref_id: contentItem.id,
        origin: 'schedule_delivery'
      });

    if (deductError) {
      console.error('Error deducting credit:', deductError);
    }

    // 8. Mark slot as delivered
    await supabase
      .from('influencer_content_schedule')
      .update({ 
        status: 'delivered',
        delivered_content_item_id: contentItem.id,
        updated_at: new Date().toISOString()
      })
      .eq('id', slot.id);

    // 9. Log activity
    await supabase
      .from('activity_logs')
      .insert({
        influencer_id: targetInfluencerId,
        event_type: 'content_generated',
        message: `Conteúdo ${slot.content_type} gerado automaticamente`,
        payload: {
          slot_id: slot.id,
          content_item_id: contentItem.id,
          content_type: slot.content_type,
          scheduled_for: slot.scheduled_for
        }
      });

    return new Response(
      JSON.stringify({
        success: true,
        slot_id: slot.id,
        content_item_id: contentItem.id,
        content_type: slot.content_type,
        credit_type: creditType,
        balance_before: balance,
        balance_after: balance - 1,
        message: `Conteúdo ${slot.content_type} gerado e crédito deduzido`
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error processing delivery:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function mapContentTypeToCredit(contentType: string): string {
  switch (contentType) {
    case 'feed': return 'static_post';
    case 'story': return 'story';
    case 'video': return 'video';
    default: return 'static_post';
  }
}

function mapSlotTypeToContentType(slotType: string): string {
  switch (slotType) {
    case 'feed': return 'Post';
    case 'story': return 'Story';
    case 'video': return 'Reel';
    default: return 'Post';
  }
}

function mapSlotTypeToFormat(slotType: string): string {
  switch (slotType) {
    case 'feed': return 'feed';
    case 'story': return 'story';
    case 'video': return 'reel';
    default: return 'feed';
  }
}
