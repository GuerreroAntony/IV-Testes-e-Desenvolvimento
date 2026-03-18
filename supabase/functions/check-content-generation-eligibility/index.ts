import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Check if an influencer is eligible for content generation
 * Based on: active subscription, available credits, weekly slot availability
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

    const { influencer_id, content_type } = await req.json();

    if (!influencer_id) {
      return new Response(
        JSON.stringify({ error: 'influencer_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const contentType = content_type || 'FeedPost';

    // 1. Check for active subscription
    const { data: subscription, error: subError } = await supabase
      .from('influencer_subscriptions')
      .select(`
        *,
        brand_plans (
          id, code, name,
          included_static_posts, included_videos, monthly_stories,
          weekly_posts, weekly_stories, weekly_videos
        )
      `)
      .eq('influencer_id', influencer_id)
      .eq('status', 'active')
      .single();

    if (subError || !subscription) {
      return new Response(
        JSON.stringify({
          eligible: false,
          reason: 'NO_ACTIVE_SUBSCRIPTION',
          message: 'Influenciador não possui plano ativo'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Check if within cycle
    const today = new Date().toISOString().split('T')[0];
    if (subscription.cycle_end < today) {
      return new Response(
        JSON.stringify({
          eligible: false,
          reason: 'CYCLE_EXPIRED',
          message: 'Ciclo do plano expirado',
          cycle_end: subscription.cycle_end
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Map content type to credit type
    const creditTypeMap: Record<string, string> = {
      'FeedPost': 'static_post',
      'Story': 'story',
      'VideoShort': 'video'
    };
    const creditType = creditTypeMap[contentType] || 'static_post';

    // 4. Get current cycle key (YYYY-MM)
    const cycleKey = subscription.cycle_start.substring(0, 7);

    // 5. Check credit balance
    const { data: balanceData } = await supabase
      .rpc('get_influencer_credit_balance', {
        _influencer_id: influencer_id,
        _credit_type: creditType,
        _cycle_key: cycleKey
      });

    const creditBalance = balanceData || 0;

    if (creditBalance <= 0) {
      return new Response(
        JSON.stringify({
          eligible: false,
          reason: 'NO_CREDITS',
          message: `Sem créditos disponíveis para ${contentType}`,
          credit_type: creditType,
          balance: creditBalance
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 6. Check weekly slot availability
    const { data: slotAvailable } = await supabase
      .rpc('check_weekly_slot_available', {
        _influencer_id: influencer_id,
        _content_type: contentType
      });

    if (!slotAvailable) {
      return new Response(
        JSON.stringify({
          eligible: false,
          reason: 'WEEKLY_LIMIT_REACHED',
          message: `Limite semanal de ${contentType} atingido`,
          content_type: contentType
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 7. Get weekly slot details for response
    const currentWeek = getISOWeekKey(new Date());
    const { data: weeklySlots } = await supabase
      .from('influencer_weekly_slots')
      .select('*')
      .eq('influencer_id', influencer_id)
      .eq('week_key', currentWeek)
      .single();

    return new Response(
      JSON.stringify({
        eligible: true,
        reason: 'OK',
        message: 'Influenciador elegível para geração de conteúdo',
        subscription: {
          id: subscription.id,
          plan_name: subscription.brand_plans?.name,
          cycle_end: subscription.cycle_end
        },
        credits: {
          type: creditType,
          balance: creditBalance,
          cycle_key: cycleKey
        },
        weekly_slots: weeklySlots || {
          posts_used: 0,
          posts_limit: subscription.weekly_posts_limit,
          stories_used: 0,
          stories_limit: subscription.weekly_stories_limit,
          videos_used: 0,
          videos_limit: subscription.weekly_videos_limit
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error checking eligibility:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function getISOWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-${weekNo.toString().padStart(2, '0')}`;
}
