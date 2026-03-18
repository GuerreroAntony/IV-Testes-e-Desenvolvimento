import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, restore } = await req.json();
    
    if (!influencerId) {
      return new Response(
        JSON.stringify({ error: "influencerId is required" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[archive-influencer] ${restore ? 'Restoring' : 'Archiving'} influencer: ${influencerId}`);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get influencer data first
    const { data: influencer, error: fetchError } = await supabase
      .from("influencers")
      .select("id, name, handle, status")
      .eq("id", influencerId)
      .single();

    if (fetchError || !influencer) {
      console.error("[archive-influencer] Influencer not found:", fetchError);
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (restore) {
      // Restore archived influencer
      const { error: updateError } = await supabase
        .from("influencers")
        .update({
          status: "Active",
          archived_at: null,
        })
        .eq("id", influencerId);

      if (updateError) throw updateError;

      // Log restoration
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Published",
        message: `Influencer restored from archive: ${influencer.name}`,
        payload: { action: "influencer_restored", handle: influencer.handle },
      });

      console.log(`[archive-influencer] Influencer restored: ${influencer.name}`);
      
      return new Response(
        JSON.stringify({ success: true, action: "restored", influencer: influencer.name }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // Archive influencer
      const { error: updateError } = await supabase
        .from("influencers")
        .update({
          status: "Archived",
          archived_at: new Date().toISOString(),
        })
        .eq("id", influencerId);

      if (updateError) throw updateError;

      // Cancel pending jobs
      const { data: pendingJobs } = await supabase
        .from("publish_jobs")
        .select("id")
        .eq("influencer_id", influencerId)
        .in("status", ["Queued", "Processing"]);

      if (pendingJobs && pendingJobs.length > 0) {
        await supabase
          .from("publish_jobs")
          .update({ status: "Cancelled", last_error: "Influencer archived" })
          .eq("influencer_id", influencerId)
          .in("status", ["Queued", "Processing"]);
        
        console.log(`[archive-influencer] Cancelled ${pendingJobs.length} pending publish jobs`);
      }

      // Cancel pending visual jobs
      const { data: pendingVisualJobs } = await supabase
        .from("visual_jobs")
        .select("id")
        .eq("influencer_id", influencerId)
        .in("status", ["Queued", "Processing"]);

      if (pendingVisualJobs && pendingVisualJobs.length > 0) {
        await supabase
          .from("visual_jobs")
          .update({ status: "Cancelled", last_error: "Influencer archived" })
          .eq("influencer_id", influencerId)
          .in("status", ["Queued", "Processing"]);
        
        console.log(`[archive-influencer] Cancelled ${pendingVisualJobs.length} pending visual jobs`);
      }

      // Log archival
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Paused",
        message: `Influencer archived: ${influencer.name}`,
        payload: { 
          action: "influencer_archived", 
          handle: influencer.handle,
          cancelled_publish_jobs: pendingJobs?.length || 0,
          cancelled_visual_jobs: pendingVisualJobs?.length || 0,
        },
      });

      console.log(`[archive-influencer] Influencer archived: ${influencer.name}`);
      
      return new Response(
        JSON.stringify({ 
          success: true, 
          action: "archived", 
          influencer: influencer.name,
          cancelledJobs: (pendingJobs?.length || 0) + (pendingVisualJobs?.length || 0),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error: unknown) {
    console.error("[archive-influencer] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
