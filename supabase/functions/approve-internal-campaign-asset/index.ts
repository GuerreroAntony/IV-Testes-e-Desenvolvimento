import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface ApproveAssetRequest {
  asset_id: string;
  edited_caption?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Verify caller
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get brand client for this user
    const { data: brandClient } = await supabase
      .from('brand_clients')
      .select('id, name, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!brandClient) {
      return new Response(JSON.stringify({ error: 'Not a brand client' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check subscription status
    if (brandClient.status === 'suspended') {
      return new Response(JSON.stringify({ 
        error: 'Conta suspensa',
        message: 'Sua assinatura está suspensa. Entre em contato para regularizar.'
      }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const body: ApproveAssetRequest = await req.json();
    const { asset_id, edited_caption } = body;

    if (!asset_id) {
      return new Response(JSON.stringify({ error: 'asset_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[approve-internal-campaign-asset] User ${user.id} approving asset ${asset_id}`);

    // Get asset and verify ownership
    const { data: asset, error: assetError } = await supabase
      .from('campaign_assets')
      .select(`
        *,
        campaigns (id, name, owner_brand_client_id),
        influencers (id, name, handle)
      `)
      .eq('id', asset_id)
      .eq('brand_client_id', brandClient.id)
      .maybeSingle();

    if (assetError || !asset) {
      return new Response(JSON.stringify({ error: 'Asset not found or not owned by you' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (asset.status === 'approved') {
      return new Response(JSON.stringify({ 
        error: 'Asset already approved',
        message: 'Esta peça já foi aprovada anteriormente'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check credits
    const now = new Date();
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const { data: creditBalance } = await supabase.rpc('get_brand_credit_balance', {
      _brand_client_id: brandClient.id,
      _credit_type: 'internal_asset',
      _cycle_key: cycleKey
    });

    if ((creditBalance || 0) <= 0) {
      return new Response(JSON.stringify({ 
        error: 'Créditos insuficientes',
        message: 'Você não tem créditos de artes internas disponíveis neste ciclo'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Start transaction-like operations
    const finalCaption = edited_caption || asset.caption_text;

    // 1) Create content_item for this asset (so it appears in Content Factory)
    const contentType = asset.format === 'reels' ? 'VideoShort' : 
                        asset.format === 'story' ? 'Story' : 'FeedPost';

    const { data: contentItem, error: contentError } = await supabase
      .from('content_items')
      .insert({
        influencer_id: asset.influencer_id,
        campaign_id: asset.campaign_id,
        type: contentType,
        topic: (asset.campaigns as any)?.name || 'Campanha Interna',
        caption_v1: finalCaption,
        visual_asset_url: asset.image_url,
        visual_status: 'VisualGenerated',
        visual_asset_type: 'Image',
        visual_provider: 'LovableAI',
        status: 'Approved',
        approval_status: 'AutoApproved',
        content_source: 'internal_campaign',
        needs_approval: false
      })
      .select()
      .single();

    if (contentError) {
      console.error('[approve-internal-campaign-asset] Content insert error:', contentError);
      throw contentError;
    }

    // 2) Update asset status and link to content_item
    const { error: updateError } = await supabase
      .from('campaign_assets')
      .update({
        status: 'approved',
        caption_text: finalCaption,
        content_item_id: contentItem.id,
        approved_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', asset_id);

    if (updateError) {
      console.error('[approve-internal-campaign-asset] Asset update error:', updateError);
      throw updateError;
    }

    // 3) Consume credit from ledger
    const { error: ledgerError } = await supabase
      .from('brand_credits_ledger')
      .insert({
        brand_client_id: brandClient.id,
        cycle_key: cycleKey,
        credit_type: 'internal_asset',
        delta: -1,
        reason: 'internal_campaign_asset_approved',
        ref_table: 'campaign_assets',
        ref_id: asset_id
      });

    if (ledgerError) {
      console.error('[approve-internal-campaign-asset] Ledger error:', ledgerError);
      // Don't throw - asset is already approved
    }

    // 4) Log activity
    await supabase.from('activity_logs').insert({
      event_type: 'ContentGenerated',
      influencer_id: asset.influencer_id,
      message: `Internal campaign asset approved: ${(asset.campaigns as any)?.name}`,
      payload: { 
        asset_id,
        content_item_id: contentItem.id,
        brand_client_id: brandClient.id,
        format: asset.format
      }
    });

    console.log(`[approve-internal-campaign-asset] Asset ${asset_id} approved, content ${contentItem.id} created`);

    return new Response(JSON.stringify({
      success: true,
      asset_id,
      content_item_id: contentItem.id,
      credits_remaining: (creditBalance || 1) - 1
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[approve-internal-campaign-asset] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
