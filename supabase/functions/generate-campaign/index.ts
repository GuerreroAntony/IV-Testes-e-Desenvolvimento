import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { campaign_id } = await req.json();
    
    if (!campaign_id) {
      return new Response(JSON.stringify({ error: 'campaign_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[generate-campaign] Starting generation for campaign: ${campaign_id}`);

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch campaign
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignError || !campaign) {
      console.error(`[generate-campaign] Campaign not found: ${campaign_id}`);
      return new Response(JSON.stringify({ error: 'Campaign not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // BRIEFING IS THE PRIMARY SOURCE - Extract structured info from it
    const briefing = campaign.campaign_prompt || '';
    
    if (!briefing) {
      console.error(`[generate-campaign] No briefing provided for campaign: ${campaign_id}`);
      return new Response(JSON.stringify({ error: 'Campaign briefing is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[generate-campaign] Extracting structured info from briefing...`);

    // Extract structured information from briefing using AI
    const extractionPrompt = `You are a marketing analyst. Analyze the following campaign briefing and extract structured information.

BRIEFING:
${briefing}

ADDITIONAL CONTEXT PROVIDED (use only if briefing is vague about these):
- Brand Name Provided: ${campaign.brand_name || 'NOT PROVIDED'}
- Description Provided: ${campaign.brand_description || 'NOT PROVIDED'}
- Segment Provided: ${campaign.brand_segment || 'NOT PROVIDED'}
- Target Audience Provided: ${campaign.target_audience || 'NOT PROVIDED'}
- Tone Provided: ${campaign.brand_tone || 'NOT PROVIDED'}
- Differentiators Provided: ${campaign.brand_differentials || 'NOT PROVIDED'}

Extract and return a JSON object with the following fields. For each field:
- If the briefing CLEARLY contains this information, extract it
- If the briefing is vague and additional context was provided, use the additional context
- If neither has the information, mark as "not_identified"

{
  "brand_name": "extracted or provided brand name",
  "brand_description": "what the brand/business does based on briefing",
  "brand_segment": "market segment (e.g., Food, Fashion, Tech)",
  "target_audience": "who the campaign targets",
  "brand_tone": "communication tone",
  "brand_differentiators": "what makes the brand unique",
  "product_or_service": "specific product/service being promoted",
  "campaign_objective": "what the campaign aims to achieve",
  "key_messages": "main messages to communicate (list)",
  "missing_info": ["list of critical info that could not be identified"]
}

Be precise. Only extract what is clearly stated or strongly implied.`;

    const extractionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You are a marketing analyst. Always respond with valid JSON only.' },
          { role: 'user', content: extractionPrompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!extractionResponse.ok) {
      throw new Error(`AI API error during extraction: ${extractionResponse.status}`);
    }

    const extractionData = await extractionResponse.json();
    let extractedInfo: any = {};
    
    try {
      const content = extractionData.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extractedInfo = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error('[generate-campaign] Failed to parse extraction:', e);
      extractedInfo = {};
    }

    console.log(`[generate-campaign] Extracted info:`, extractedInfo);

    // Merge extracted info with provided fields (provided fields take precedence)
    const mergedBrandContext = {
      brand_name: campaign.brand_name || extractedInfo.brand_name || 'Not identified',
      brand_description: campaign.brand_description || extractedInfo.brand_description || 'Not identified',
      brand_segment: campaign.brand_segment || extractedInfo.brand_segment || 'Not identified',
      target_audience: campaign.target_audience || extractedInfo.target_audience || 'Not identified',
      brand_tone: campaign.brand_tone || extractedInfo.brand_tone || 'Not identified',
      brand_differentials: campaign.brand_differentials || extractedInfo.brand_differentiators || 'Not identified',
      product_or_service: extractedInfo.product_or_service || 'General promotion',
      campaign_objective: extractedInfo.campaign_objective || campaign.objective || 'Brand awareness',
      key_messages: extractedInfo.key_messages || '',
      missing_info: extractedInfo.missing_info || [],
    };

    // Update campaign with extracted/merged info
    await supabase
      .from('campaigns')
      .update({
        brand_name: mergedBrandContext.brand_name !== 'Not identified' ? mergedBrandContext.brand_name : null,
        brand_description: mergedBrandContext.brand_description !== 'Not identified' ? mergedBrandContext.brand_description : null,
        brand_segment: mergedBrandContext.brand_segment !== 'Not identified' ? mergedBrandContext.brand_segment : null,
        target_audience: mergedBrandContext.target_audience !== 'Not identified' ? mergedBrandContext.target_audience : null,
        brand_tone: mergedBrandContext.brand_tone !== 'Not identified' ? mergedBrandContext.brand_tone : null,
        brand_differentials: mergedBrandContext.brand_differentials !== 'Not identified' ? mergedBrandContext.brand_differentials : null,
        objective: mergedBrandContext.campaign_objective,
        key_messages: typeof mergedBrandContext.key_messages === 'string' 
          ? mergedBrandContext.key_messages 
          : JSON.stringify(mergedBrandContext.key_messages),
      })
      .eq('id', campaign_id);

    // Fetch campaign influencers
    const { data: campaignInfluencers, error: ciError } = await supabase
      .from('campaign_influencers')
      .select('influencer_id, status')
      .eq('campaign_id', campaign_id);

    if (ciError) throw ciError;

    let influencerIds = campaignInfluencers?.map(ci => ci.influencer_id) || [];
    
    // If no influencers selected, fetch all active influencers
    if (influencerIds.length === 0) {
      console.log(`[generate-campaign] No influencers selected, fetching all active influencers`);
      
      const { data: activeInfluencers, error: activeError } = await supabase
        .from('influencers')
        .select('id')
        .eq('status', 'Active')
        .is('deleted_at', null);

      if (activeError) throw activeError;

      influencerIds = activeInfluencers?.map(i => i.id) || [];

      // Add them to campaign_influencers
      if (influencerIds.length > 0) {
        const { error: insertError } = await supabase
          .from('campaign_influencers')
          .insert(
            influencerIds.map(influencer_id => ({
              campaign_id,
              influencer_id,
              status: 'pending'
            }))
          );

        if (insertError) {
          console.error(`[generate-campaign] Error adding influencers:`, insertError);
        }
      }
    }

    if (influencerIds.length === 0) {
      console.log(`[generate-campaign] No active influencers found`);
      return new Response(JSON.stringify({ 
        error: 'No influencers available for this campaign',
        success: false 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[generate-campaign] Generating content for ${influencerIds.length} influencers`);

    // Fetch influencers with their personas and owner_type
    const { data: influencers, error: infError } = await supabase
      .from('influencers')
      .select('*, personas(*)')
      .in('id', influencerIds);

    if (infError) throw infError;

    // Determine brand type and AI behavior
    const isUnknownBrand = campaign.brand_type === 'unknown';
    const brandTypeInstruction = isUnknownBrand
      ? `CRITICAL: This is a NEW/UNKNOWN brand. You MUST use ONLY the information extracted from the briefing. Do NOT assume any external knowledge, do NOT invent facts, differentiators, or generic marketing phrases. Every claim must come from the briefing.`
      : `This is a KNOWN brand. You may use general knowledge to complement the briefing, but the briefing ALWAYS takes precedence over any external information.`;

    // Build product images context
    const productImagesContext = campaign.brand_product_images && Array.isArray(campaign.brand_product_images) && campaign.brand_product_images.length > 0
      ? `- Product Images Available: ${campaign.brand_product_images.length} reference image(s) uploaded`
      : '';

    // Build comprehensive brand context for AI - BRIEFING IS PRIMARY
    const brandContext = `
${brandTypeInstruction}

ORIGINAL BRIEFING (PRIMARY SOURCE - USE THIS AS THE FOUNDATION):
${briefing}

EXTRACTED/PROVIDED CONTEXT:
- Brand Name: ${mergedBrandContext.brand_name}
- Brand Description: ${mergedBrandContext.brand_description}
- Market Segment: ${mergedBrandContext.brand_segment}
- Target Audience: ${mergedBrandContext.target_audience}
- Key Differentiators: ${mergedBrandContext.brand_differentials}
- Desired Tone: ${mergedBrandContext.brand_tone}
- Product/Service: ${mergedBrandContext.product_or_service}
- Campaign Objective: ${mergedBrandContext.campaign_objective}
- Key Messages: ${typeof mergedBrandContext.key_messages === 'string' ? mergedBrandContext.key_messages : JSON.stringify(mergedBrandContext.key_messages)}
- Keywords: ${campaign.brand_keywords || 'Not specified'}
- Website: ${campaign.brand_website || 'Not provided'}
- Logo Available: ${campaign.brand_logo_url ? 'Yes' : 'No'}
${productImagesContext}
- Strategic Notes: ${campaign.strategic_notes || 'None'}
- CTA: ${campaign.cta || 'Not specified'}
- Do NOT say: ${campaign.do_not_say || 'Nothing specific'}
${mergedBrandContext.missing_info?.length > 0 ? `\nNOTE: The following info was NOT identified and should NOT be assumed: ${mergedBrandContext.missing_info.join(', ')}` : ''}
`.trim();

    // Get cadence settings from campaign
    // For B2C campaigns, generate only 1 post per influencer as a free preview
    const isB2C = campaign.campaign_type === 'B2C';
    const postsPerInfluencer = isB2C ? 1 : (campaign.posts_per_influencer ?? 1);
    const reelsPerInfluencer = isB2C ? 0 : (campaign.reels_per_influencer ?? 1);
    const storiesEnabled = isB2C ? false : (campaign.stories_enabled ?? true);
    const storiesPerInfluencer = isB2C ? 0 : (campaign.stories_per_influencer ?? 2);

    console.log(`[generate-campaign] Campaign type: ${campaign.campaign_type}, Cadence: ${postsPerInfluencer} posts, ${reelsPerInfluencer} reels, ${storiesEnabled ? storiesPerInfluencer + ' stories' : 'no stories'} per influencer`);

    // Generate content for each influencer based on cadence
    const results: any[] = [];

    for (const influencer of influencers || []) {
      const persona = influencer.personas;
      const influencerLanguage = influencer.language || campaign.language || 'pt-BR';
      
      console.log(`[generate-campaign] Generating content for ${influencer.name} (${influencer.id})`);

      // Generate FeedPosts
      for (let i = 0; i < postsPerInfluencer; i++) {
        const postResult = await generateContentItem(
          supabase,
          campaign,
          brandContext,
          mergedBrandContext,
          influencer,
          persona,
          influencerLanguage,
          'FeedPost',
          'StaticPhoto',
          isUnknownBrand
        );

        results.push({
          influencer_id: influencer.id,
          influencer_name: influencer.name,
          content_type: 'post',
          index: i + 1,
          success: postResult.success,
          content_id: postResult.content_id,
          error: postResult.error
        });
      }

      // Generate Reels
      for (let i = 0; i < reelsPerInfluencer; i++) {
        const reelResult = await generateContentItem(
          supabase,
          campaign,
          brandContext,
          mergedBrandContext,
          influencer,
          persona,
          influencerLanguage,
          'FeedPost',
          'ReelVideo',
          isUnknownBrand
        );

        results.push({
          influencer_id: influencer.id,
          influencer_name: influencer.name,
          content_type: 'reel',
          index: i + 1,
          success: reelResult.success,
          content_id: reelResult.content_id,
          error: reelResult.error
        });
      }

      // Generate Stories if enabled
      if (storiesEnabled) {
        for (let i = 0; i < storiesPerInfluencer; i++) {
          const storyResult = await generateContentItem(
            supabase,
            campaign,
            brandContext,
            mergedBrandContext,
            influencer,
            persona,
            influencerLanguage,
            'Story',
            'Story',
            isUnknownBrand
          );

          results.push({
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            content_type: 'story',
            index: i + 1,
            success: storyResult.success,
            content_id: storyResult.content_id,
            error: storyResult.error
          });
        }
      }

      // Determine if this is a user-created influencer that requires owner approval
      const isUserCreated = influencer.owner_type === 'user_created';
      const ownerApprovalStatus = isUserCreated ? 'pending' : 'not_required';
      
      // Calculate token cost and owner revenue (example: 70% to owner)
      const contentCount = postsPerInfluencer + reelsPerInfluencer + (storiesEnabled ? storiesPerInfluencer : 0);
      const tokenCostPerContent = 10; // Base token cost per content item
      const tokenCost = contentCount * tokenCostPerContent;
      const ownerRevenue = isUserCreated ? Math.floor(tokenCost * 0.7) : 0;

      // Update campaign_influencer status with approval workflow
      await supabase
        .from('campaign_influencers')
        .update({ 
          status: isUserCreated ? 'pending_approval' : 'generated',
          content_generated_at: new Date().toISOString(),
          owner_approval_status: ownerApprovalStatus,
          token_cost: tokenCost,
          owner_revenue: ownerRevenue
        })
        .eq('campaign_id', campaign_id)
        .eq('influencer_id', influencer.id);

      // Log activity
      await supabase.from('activity_logs').insert({
        influencer_id: influencer.id,
        event_type: 'ContentGenerated',
        message: isUserCreated 
          ? `Campaign content generated, awaiting owner approval: ${campaign.name}`
          : `Campaign content generated: ${campaign.name}`,
        payload: { 
          campaign_id, 
          results: results.filter(r => r.influencer_id === influencer.id),
          owner_approval_required: isUserCreated,
          token_cost: tokenCost,
          owner_revenue: ownerRevenue
        }
      });
    }

    // Update campaign status
    const successCount = results.filter(r => r.success).length;
    const allSuccess = successCount === results.length;

    await supabase
      .from('campaigns')
      .update({
        status: allSuccess ? 'Generated' : 'Draft',
        generated_at: new Date().toISOString()
      })
      .eq('id', campaign_id);

    console.log(`[generate-campaign] Completed. ${successCount}/${results.length} content items generated successfully`);

    return new Response(JSON.stringify({
      success: true,
      campaign_id,
      extracted_info: mergedBrandContext,
      missing_info: mergedBrandContext.missing_info,
      results,
      summary: {
        total: results.length,
        success: successCount,
        failed: results.filter(r => !r.success).length
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[generate-campaign] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      success: false
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

// Helper function to generate a single content item
async function generateContentItem(
  supabase: any,
  campaign: any,
  brandContext: string,
  mergedBrandContext: any,
  influencer: any,
  persona: any,
  language: string,
  type: 'FeedPost' | 'Story',
  format: string,
  isUnknownBrand: boolean
): Promise<{ success: boolean; content_id?: string; error?: string }> {
  
  const isReel = format === 'ReelVideo';

  const unknownBrandRules = isUnknownBrand ? `
CRITICAL RULES FOR UNKNOWN BRAND:
- Use ONLY information from the briefing
- NEVER use generic phrases like "industry leader", "best quality", "trusted brand"
- NEVER invent features, benefits, or claims not in the briefing
- If something wasn't mentioned in the briefing, DO NOT include it
- Be specific about what was mentioned, vague about what wasn't` : '';

  const contentPrompt = `You are creating Instagram ${isReel ? 'Reel video script' : 'post'} content for a campaign.

${brandContext}

${unknownBrandRules}

INFLUENCER:
Name: ${influencer.name}
Niche: ${influencer.niche}
Tone: ${influencer.tone || 'Authentic and engaging'}
${persona?.voice_style ? `Voice Style: ${persona.voice_style}` : ''}
${persona?.content_pillars ? `Content Pillars: ${JSON.stringify(persona.content_pillars)}` : ''}
${persona?.do_list ? `DO: ${persona.do_list}` : ''}
${persona?.dont_list ? `DON'T: ${persona.dont_list}` : ''}

RULES:
- ${campaign.use_influencer_name_in_text ? 'You CAN use the influencer\'s name naturally in the text' : 'Do NOT mention the influencer\'s name'}
- Language: ${language}
- Adapt the campaign message to fit this influencer's unique voice
- Keep it authentic and human, never robotic or AI-generated sounding
- Never mention AI, automation, or technology
- Match the brand's desired tone while maintaining the influencer's voice
${isReel ? '- This is for a Reel video, so include a compelling hook in the first 3 seconds' : ''}

Generate a JSON response:
{
  "topic": "Main topic/angle for this ${isReel ? 'reel' : 'post'} that connects the brand with the influencer's niche",
  "hook_a": "First attention-grabbing hook (max 80 chars)",
  "hook_b": "Alternative hook (max 80 chars)",
  "caption_v1": "Short caption (max 180 chars)",
  "caption_v2": "Medium caption (max 420 chars)",
  "caption_v3": "Long caption (max 800 chars)",
  "hashtags": "5-10 relevant hashtags",
  "cta": "Call to action adapted to this influencer",
  "media_prompt": "Visual description for ${isReel ? 'video' : 'image'} generation that represents the brand accurately using ONLY what's in the briefing"
}`;

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    
    const contentResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You are a social media content creator. Always respond with valid JSON only.' },
          { role: 'user', content: contentPrompt }
        ],
        temperature: 0.8,
      }),
    });

    if (!contentResponse.ok) {
      console.error(`[generate-campaign] AI API error for ${influencer.name}: ${contentResponse.status}`);
      return { success: false, error: 'AI generation failed' };
    }

    const contentData = await contentResponse.json();
    let generatedContent: any = {};

    try {
      const content = contentData.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        generatedContent = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error('[generate-campaign] Failed to parse content:', e);
      return { success: false, error: 'Failed to parse AI response' };
    }

    // Adjust media prompt based on use_influencer_in_art setting
    let mediaPrompt = generatedContent.media_prompt || `Instagram ${isReel ? 'reel' : 'post'} about ${generatedContent.topic}`;
    if (campaign.use_influencer_in_art && influencer.identity_descriptor) {
      mediaPrompt = `${mediaPrompt}. Feature the creator: ${influencer.identity_descriptor}`;
    } else if (!campaign.use_influencer_in_art) {
      mediaPrompt = `${mediaPrompt}. Do NOT include any person or face. Focus on product, lifestyle, or conceptual imagery.`;
    }

    // Add brand logo and product anchor instructions if available
    if (campaign.brand_logo_url) {
      mediaPrompt = `${mediaPrompt}. Include the brand logo as a visual element (reference: ${campaign.brand_logo_url}). The logo should be visible but not dominate the image.`;
    }
    
    // CRITICAL: Include ALL product/environment images as mandatory references
    const productImages = campaign.brand_product_images as string[] | null;
    if (productImages && Array.isArray(productImages) && productImages.length > 0) {
      // Include ALL images with explicit instructions
      productImages.forEach((imgUrl, index) => {
        if (index === 0) {
          mediaPrompt = `${mediaPrompt}. MANDATORY: Feature the product exactly as shown in this reference image: ${imgUrl}. The product must be prominently featured and visually consistent.`;
        } else {
          mediaPrompt = `${mediaPrompt}. MANDATORY: Use this reference image as the background/environment: ${imgUrl}. The scene/location must match this reference exactly, do NOT invent a different background.`;
        }
      });
    }

    // Create content item linked to campaign
    const { data: contentItem, error: contentError } = await supabase
      .from('content_items')
      .insert({
        influencer_id: influencer.id,
        campaign_id: campaign.id,
        type: type,
        format: format,
        format_type: format, // CRITICAL: Define format_type for visual queue to use correct dimensions
        topic: generatedContent.topic,
        hook_a: generatedContent.hook_a,
        hook_b: generatedContent.hook_b,
        caption_v1: generatedContent.caption_v1,
        caption_v2: generatedContent.caption_v2,
        caption_v3: generatedContent.caption_v3,
        hashtags: generatedContent.hashtags,
        cta: generatedContent.cta,
        media_prompt: mediaPrompt,
        language: language,
        status: 'Draft',
        visual_status: 'VisualQueued',
        visual_asset_type: isReel ? 'Video' : 'Image',
        includes_creator_face: campaign.use_influencer_in_art,
        day_key: campaign.start_date || new Date().toISOString().split('T')[0],
      })
      .select()
      .single();

    if (contentError) {
      console.error('[generate-campaign] Failed to create content:', contentError);
      return { success: false, error: contentError.message };
    }

    // Create visual job
    await supabase.from('visual_jobs').insert({
      content_item_id: contentItem.id,
      influencer_id: influencer.id,
      status: 'Queued',
      provider: 'LovableAI',
    });

    return { success: true, content_id: contentItem.id };

  } catch (error) {
    console.error('[generate-campaign] Content generation error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}
