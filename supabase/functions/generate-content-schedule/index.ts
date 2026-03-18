import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Generate content schedule slots for an influencer based on their plan
 * Creates daily slots for feed/story/video according to distribution rules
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

    const { influencer_id, month_offset = 0 } = await req.json();

    if (!influencer_id) {
      return new Response(
        JSON.stringify({ error: 'influencer_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Get influencer subscription with plan details
    const { data: subscription, error: subError } = await supabase
      .from('influencer_subscriptions')
      .select(`
        *,
        brand_plans (
          id, code, name, content_type,
          included_static_posts, monthly_stories, included_videos,
          weekly_posts, weekly_stories, weekly_videos
        )
      `)
      .eq('influencer_id', influencer_id)
      .eq('status', 'active')
      .maybeSingle();

    if (subError || !subscription) {
      return new Response(
        JSON.stringify({ error: 'No active subscription found', details: subError }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const plan = subscription.brand_plans;
    if (!plan) {
      return new Response(
        JSON.stringify({ error: 'Plan not found for subscription' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Calculate schedule month
    const now = new Date();
    const targetMonth = new Date(now.getFullYear(), now.getMonth() + month_offset, 1);
    const daysInMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();

    // 3. Determine distribution based on plan
    const contentType = plan.content_type || 'full';
    const postsPerMonth = plan.included_static_posts || 0;
    const storiesPerMonth = plan.monthly_stories || 0;
    const videosPerMonth = plan.included_videos || 0;

    // Distribution patterns based on monthly totals
    // Pass the actual month/year for correct day-of-week calculation
    const monthYear = { year: targetMonth.getFullYear(), month: targetMonth.getMonth() };
    const feedDays = getDistributionDays(postsPerMonth, daysInMonth, monthYear);
    const storyDays = getDistributionDays(storiesPerMonth, daysInMonth, monthYear);
    const videoDays = getDistributionDays(videosPerMonth, daysInMonth, monthYear);

    // 4. Generate slots
    const slots: Array<{
      influencer_id: string;
      subscription_id: string;
      scheduled_for: string;
      content_type: string;
      status: string;
    }> = [];

    // Default posting time: 19:00 São Paulo
    const postingHour = 19;
    const postingMinute = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), day, postingHour, postingMinute);
      const scheduledFor = toSaoPauloTime(date);

      // Feed posts (only for image/full plans)
      if (contentType !== 'video' && feedDays.includes(day)) {
        slots.push({
          influencer_id,
          subscription_id: subscription.id,
          scheduled_for: scheduledFor,
          content_type: 'feed',
          status: 'pending'
        });
      }

      // Stories (only for image/full plans)
      if (contentType !== 'video' && storyDays.includes(day)) {
        // Stories at different time (17:00)
        const storyDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), day, 17, 0);
        slots.push({
          influencer_id,
          subscription_id: subscription.id,
          scheduled_for: toSaoPauloTime(storyDate),
          content_type: 'story',
          status: 'pending'
        });
      }

      // Videos (only for video/full plans)
      if (contentType !== 'image' && videoDays.includes(day)) {
        // Videos at different time (20:00)
        const videoDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), day, 20, 0);
        slots.push({
          influencer_id,
          subscription_id: subscription.id,
          scheduled_for: toSaoPauloTime(videoDate),
          content_type: 'video',
          status: 'pending'
        });
      }
    }

    // 5. Insert slots (ignore conflicts)
    let insertedCount = 0;
    let skippedCount = 0;

    for (const slot of slots) {
      const { error: insertError } = await supabase
        .from('influencer_content_schedule')
        .insert(slot);
      
      if (insertError) {
        if (insertError.code === '23505') { // Unique violation
          skippedCount++;
        } else {
          console.error('Error inserting slot:', insertError);
        }
      } else {
        insertedCount++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        influencer_id,
        month: `${targetMonth.getFullYear()}-${String(targetMonth.getMonth() + 1).padStart(2, '0')}`,
        plan_name: plan.name,
        content_type: contentType,
        distribution: {
          feed: { total: postsPerMonth, scheduled_days: feedDays.length },
          story: { total: storiesPerMonth, scheduled_days: storyDays.length },
          video: { total: videosPerMonth, scheduled_days: videoDays.length }
        },
        slots_created: insertedCount,
        slots_skipped: skippedCount
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error generating schedule:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Get days of month to post based on frequency
 * Uses correct distribution logic:
 * - 12/month = 3/week (Mon, Wed, Fri)
 * - 20/month = 5/week (Mon-Fri)
 * - 30/month = 7/week (Every day)
 * 
 * @param postsPerMonth Total posts for the month
 * @param daysInMonth Total days in the month
 * @param monthYear Object with year and month (0-indexed)
 * @returns Array of day numbers (1-indexed)
 */
function getDistributionDays(
  postsPerMonth: number, 
  daysInMonth: number,
  monthYear?: { year: number; month: number }
): number[] {
  if (postsPerMonth <= 0) return [];

  const days: number[] = [];
  
  // Use provided month or current month
  const now = new Date();
  const year = monthYear?.year ?? now.getFullYear();
  const month = monthYear?.month ?? now.getMonth();

  // Define weekly pattern based on monthly total
  // These are the OFFICIAL plan distributions
  let weeklyPattern: number[];
  
  if (postsPerMonth <= 12) {
    // 12/month = 3/week: Mon(1), Wed(3), Fri(5)
    weeklyPattern = [1, 3, 5];
  } else if (postsPerMonth <= 20) {
    // 20/month = 5/week: Mon-Fri (1-5)
    weeklyPattern = [1, 2, 3, 4, 5];
  } else {
    // 30/month = 7/week: Every day (0-6)
    weeklyPattern = [0, 1, 2, 3, 4, 5, 6];
  }

  // Map pattern to actual month days
  let postsScheduled = 0;
  for (let day = 1; day <= daysInMonth && postsScheduled < postsPerMonth; day++) {
    const date = new Date(year, month, day);
    const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, etc.
    
    if (weeklyPattern.includes(dayOfWeek)) {
      days.push(day);
      postsScheduled++;
    }
  }

  return days;
}

/**
 * Convert date to São Paulo timezone ISO string
 */
function toSaoPauloTime(date: Date): string {
  // São Paulo is UTC-3
  const offset = -3 * 60 * 60 * 1000;
  const saoPauloDate = new Date(date.getTime() + offset);
  return saoPauloDate.toISOString();
}
