import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('[VisualQueueWatchdog] Starting watchdog check');

    // Find jobs stuck in Processing for more than 10 minutes
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const { data: stuckJobs, error: stuckError } = await supabase
      .from('visual_jobs')
      .select('*')
      .eq('status', 'Processing')
      .lt('updated_at', tenMinutesAgo);

    if (stuckError) {
      console.error('[VisualQueueWatchdog] Error fetching stuck jobs:', stuckError);
      throw stuckError;
    }

    if (!stuckJobs || stuckJobs.length === 0) {
      console.log('[VisualQueueWatchdog] No stuck jobs found');
      return new Response(JSON.stringify({ recovered: 0, message: 'No stuck jobs found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`[VisualQueueWatchdog] Found ${stuckJobs.length} stuck jobs to recover`);

    let recovered = 0;

    for (const job of stuckJobs) {
      try {
        // Reset job to Queued
        await supabase
          .from('visual_jobs')
          .update({ 
            status: 'Queued', 
            updated_at: new Date().toISOString() 
          })
          .eq('id', job.id);

        // Reset content item visual status
        await supabase
          .from('content_items')
          .update({ visual_status: 'VisualQueued' })
          .eq('id', job.content_item_id);

        // Log the recovery
        await supabase
          .from('activity_logs')
          .insert({
            event_type: 'Error',
            influencer_id: job.influencer_id,
            message: `Visual job recovered by watchdog after being stuck in Processing`,
            payload: {
              job_id: job.id,
              content_item_id: job.content_item_id,
              stuck_since: job.updated_at,
              recovered_at: new Date().toISOString()
            }
          });

        console.log(`[VisualQueueWatchdog] Recovered job ${job.id}`);
        recovered++;

      } catch (error) {
        console.error(`[VisualQueueWatchdog] Error recovering job ${job.id}:`, error);
      }
    }

    console.log(`[VisualQueueWatchdog] Completed - Recovered ${recovered} jobs`);

    return new Response(JSON.stringify({ 
      recovered,
      message: `Recovered ${recovered} stuck jobs`
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[VisualQueueWatchdog] Fatal error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
