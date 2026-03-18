import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { campaign_id, influencer_id } = await req.json();
    
    if (!campaign_id) {
      return new Response(JSON.stringify({ error: 'campaign_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Check if this is a B2C campaign
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('campaign_type, status')
      .eq('id', campaign_id)
      .single();

    if (campaignError) {
      console.error('Error fetching campaign:', campaignError);
      return new Response(JSON.stringify({ error: 'Campaign not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const isB2C = campaign.campaign_type === 'B2C';
    console.log(`[approve-campaign] Campaign ${campaign_id} is ${isB2C ? 'B2C' : 'internal'}`);

    // For B2C campaigns, trigger automatic rollout
    if (isB2C) {
      console.log(`[approve-campaign] Triggering B2C rollout for campaign ${campaign_id}`);
      
      // Call b2c-campaign-rollout function
      const { data: rolloutResult, error: rolloutError } = await supabase.functions.invoke(
        'b2c-campaign-rollout',
        {
          body: { campaign_id, trigger_type: 'approval' }
        }
      );

      if (rolloutError) {
        console.error('[approve-campaign] B2C rollout error:', rolloutError);
        return new Response(JSON.stringify({ 
          error: 'B2C rollout failed: ' + rolloutError.message,
          success: false
        }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({
        success: true,
        campaign_type: 'B2C',
        rollout: rolloutResult,
        message: 'B2C campaign approved and content rolled out'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Standard internal campaign approval logic
    // Build query for content items
    let contentQuery = supabase
      .from('content_items')
      .update({
        status: 'Approved',
        approval_status: 'AutoApproved'
      })
      .eq('campaign_id', campaign_id)
      .eq('status', 'Draft');

    // If influencer_id provided, approve only for that influencer
    if (influencer_id) {
      contentQuery = contentQuery.eq('influencer_id', influencer_id);
    }

    const { data: updatedContent, error: contentError } = await contentQuery.select();

    if (contentError) throw contentError;

    // Update campaign_influencers status
    let ciQuery = supabase
      .from('campaign_influencers')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString()
      })
      .eq('campaign_id', campaign_id);

    if (influencer_id) {
      ciQuery = ciQuery.eq('influencer_id', influencer_id);
    }

    await ciQuery;

    // Check if all influencers are approved
    const { data: pendingInfluencers } = await supabase
      .from('campaign_influencers')
      .select('influencer_id')
      .eq('campaign_id', campaign_id)
      .neq('status', 'approved');

    // If all approved, update campaign status
    if (!pendingInfluencers || pendingInfluencers.length === 0) {
      await supabase
        .from('campaigns')
        .update({
          status: 'Active',
          approved_at: new Date().toISOString()
        })
        .eq('id', campaign_id);
    }

    return new Response(JSON.stringify({
      success: true,
      campaign_type: 'internal',
      approved_count: updatedContent?.length || 0,
      all_approved: !pendingInfluencers || pendingInfluencers.length === 0
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Campaign approval error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
