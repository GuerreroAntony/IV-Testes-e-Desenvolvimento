import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Language to Timezone mapping
const LANGUAGE_TIMEZONE_MAP: Record<string, string> = {
  'pt-BR': 'America/Sao_Paulo',
  'en-US': 'America/New_York',
  'en-GB': 'Europe/London',
  'es-ES': 'Europe/Madrid',
  'es-MX': 'America/Mexico_City',
  'fr-FR': 'Europe/Paris',
  'it-IT': 'Europe/Rome',
};

// Content type posting windows
const POSTING_WINDOWS = {
  FeedPost: { start: '08:30', end: '21:30' },
  Story: { start: '07:00', end: '22:30' },
  VideoShort: { start: '11:00', end: '20:00' },
};

function resolveTimezone(influencer: any): string {
  if (influencer.timezone) return influencer.timezone;
  const language = influencer.language || 'pt-BR';
  return LANGUAGE_TIMEZONE_MAP[language] || 'America/Sao_Paulo';
}

function getTodayForTimezone(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

function addDays(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

function getRandomTimeInWindow(start: string, end: string): string {
  const [startHour, startMin] = start.split(':').map(Number);
  const [endHour, endMin] = end.split(':').map(Number);
  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;
  const randomMinutes = Math.floor(Math.random() * (endMinutes - startMinutes)) + startMinutes;
  const hours = Math.floor(randomMinutes / 60);
  const minutes = randomMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function getTimezoneOffset(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    timeZoneName: 'longOffset'
  });
  const parts = formatter.formatToParts(now);
  const offsetPart = parts.find(p => p.type === 'timeZoneName');
  const offsetStr = offsetPart?.value || 'GMT';
  const match = offsetStr.match(/GMT([+-]?)(\d{1,2}):?(\d{2})?/);
  if (match) {
    const sign = match[1] || '+';
    const hours = match[2].padStart(2, '0');
    const minutes = match[3] || '00';
    return `${sign}${hours}:${minutes}`;
  }
  return '-03:00';
}

function createScheduledDateTime(dateStr: string, timeStr: string, timezone: string): string {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const offset = getTimezoneOffset(timezone);
  const seconds = Math.floor(Math.random() * 60).toString().padStart(2, '0');
  const isoString = `${dateStr}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds}${offset}`;
  const date = new Date(isoString);
  return date.toISOString();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { campaign_id, trigger_type = 'approval' } = await req.json();
    
    if (!campaign_id) {
      return new Response(JSON.stringify({ error: 'campaign_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`[b2c-rollout] Starting rollout for campaign: ${campaign_id}, trigger: ${trigger_type}`);

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch campaign with validation
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignError || !campaign) {
      console.error(`[b2c-rollout] Campaign not found: ${campaign_id}`);
      return new Response(JSON.stringify({ error: 'Campaign not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Validate B2C campaign
    if (campaign.campaign_type !== 'B2C') {
      console.log(`[b2c-rollout] Campaign ${campaign_id} is not B2C type, skipping`);
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Campaign is not B2C type',
        campaign_type: campaign.campaign_type 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Check if already rolled out
    const { data: existingContent } = await supabase
      .from('content_items')
      .select('id')
      .eq('campaign_id', campaign_id)
      .limit(1);

    if (existingContent && existingContent.length > 0) {
      console.log(`[b2c-rollout] Campaign ${campaign_id} already has content, checking for re-rollout`);
    }

    // Fetch campaign influencers
    const { data: campaignInfluencers, error: ciError } = await supabase
      .from('campaign_influencers')
      .select('influencer_id, status')
      .eq('campaign_id', campaign_id);

    if (ciError) throw ciError;

    let influencerIds = campaignInfluencers?.map(ci => ci.influencer_id) || [];
    
    // If no influencers, use all active
    if (influencerIds.length === 0) {
      console.log(`[b2c-rollout] No influencers selected, using all active`);
      const { data: activeInfluencers } = await supabase
        .from('influencers')
        .select('id')
        .eq('status', 'Active')
        .is('deleted_at', null);

      influencerIds = activeInfluencers?.map(i => i.id) || [];

      if (influencerIds.length > 0) {
        await supabase.from('campaign_influencers').insert(
          influencerIds.map(influencer_id => ({
            campaign_id,
            influencer_id,
            status: 'pending'
          }))
        );
      }
    }

    if (influencerIds.length === 0) {
      return new Response(JSON.stringify({ 
        error: 'No influencers available',
        success: false 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Fetch influencers with personas and safety rules
    const { data: influencers } = await supabase
      .from('influencers')
      .select('*, personas(*), safety_rules(*)')
      .in('id', influencerIds);

    // Fetch settings for sandbox mode
    const { data: settings } = await supabase
      .from('settings')
      .select('b2c_sandbox_mode, auto_approve_all')
      .limit(1)
      .maybeSingle();

    const isSandboxMode = settings?.b2c_sandbox_mode || false;
    const autoApprove = settings?.auto_approve_all || false;

    console.log(`[b2c-rollout] Sandbox mode: ${isSandboxMode}, Auto approve: ${autoApprove}`);
    console.log(`[b2c-rollout] Rolling out to ${influencers?.length || 0} influencers`);

    // Build B2C brand context
    const b2cContext = buildB2CContext(campaign);

    // Cadence settings
    const postsPerInfluencer = campaign.posts_per_influencer ?? 1;
    const reelsPerInfluencer = campaign.reels_per_influencer ?? 0;
    const storiesPerInfluencer = campaign.stories_per_influencer ?? 1;
    const storiesEnabled = campaign.stories_enabled ?? true;

    // Get all existing scheduled times to avoid collisions
    const { data: existingScheduled } = await supabase
      .from('content_items')
      .select('scheduled_at')
      .eq('status', 'Scheduled')
      .not('scheduled_at', 'is', null);

    const scheduledMinutes = new Set<string>(
      (existingScheduled || [])
        .filter((item: any) => item.scheduled_at)
        .map((item: any) => {
          const date = new Date(item.scheduled_at);
          return `${date.toISOString().split('T')[0]}-${date.getHours()}-${date.getMinutes()}`;
      }).filter(Boolean)
    );

    const results: any[] = [];
    const campaignStartDate = campaign.start_date || getTodayForTimezone('America/Sao_Paulo');

    for (const influencer of influencers || []) {
      const persona = influencer.personas;
      const safetyRules = influencer.safety_rules?.[0];
      const timezone = resolveTimezone(influencer);
      const language = influencer.language || campaign.language || 'pt-BR';
      const maxPostsPerDay = safetyRules?.max_posts_per_day || 1;

      console.log(`[b2c-rollout] Processing ${influencer.name} (${influencer.niche})`);

      // Skip paused influencers
      if (safetyRules?.pause_reason) {
        results.push({
          influencer_id: influencer.id,
          influencer_name: influencer.name,
          status: 'skipped',
          reason: 'Influencer paused: ' + safetyRules.pause_reason
        });
        continue;
      }

      // Distribute content across days to avoid overposting
      let currentDayOffset = 0;
      let postsScheduledToday = 0;

      // Generate FeedPosts
      for (let i = 0; i < postsPerInfluencer; i++) {
        const dayKey = addDays(campaignStartDate, currentDayOffset);
        
        const contentResult = await generateB2CContent(
          supabase,
          campaign,
          b2cContext,
          influencer,
          persona,
          language,
          'FeedPost',
          'StaticPhoto',
          dayKey
        );

        if (contentResult.success && contentResult.content_id) {
          // Smart scheduling
          const scheduleResult = await scheduleContent(
            supabase,
            contentResult.content_id,
            influencer,
            timezone,
            dayKey,
            'FeedPost',
            scheduledMinutes,
            isSandboxMode,
            autoApprove
          );

          results.push({
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            content_type: 'FeedPost',
            content_id: contentResult.content_id,
            status: scheduleResult.success ? 'scheduled' : 'generated',
            scheduled_at: scheduleResult.scheduled_at,
            day_key: dayKey
          });
        } else {
          results.push({
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            content_type: 'FeedPost',
            status: 'failed',
            error: contentResult.error
          });
        }

        postsScheduledToday++;
        if (postsScheduledToday >= maxPostsPerDay) {
          currentDayOffset++;
          postsScheduledToday = 0;
        }
      }

      // Generate VideoShorts (Reels) 
      for (let i = 0; i < reelsPerInfluencer; i++) {
        const dayKey = addDays(campaignStartDate, currentDayOffset);
        
        const contentResult = await generateB2CContent(
          supabase,
          campaign,
          b2cContext,
          influencer,
          persona,
          language,
          'VideoShort',
          'ReelVideo',
          dayKey
        );

        if (contentResult.success && contentResult.content_id) {
          const scheduleResult = await scheduleContent(
            supabase,
            contentResult.content_id,
            influencer,
            timezone,
            dayKey,
            'VideoShort',
            scheduledMinutes,
            isSandboxMode,
            autoApprove
          );

          results.push({
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            content_type: 'VideoShort',
            content_id: contentResult.content_id,
            status: scheduleResult.success ? 'scheduled' : 'generated',
            scheduled_at: scheduleResult.scheduled_at,
            day_key: dayKey
          });
        } else {
          results.push({
            influencer_id: influencer.id,
            influencer_name: influencer.name,
            content_type: 'VideoShort',
            status: 'failed',
            error: contentResult.error
          });
        }

        postsScheduledToday++;
        if (postsScheduledToday >= maxPostsPerDay) {
          currentDayOffset++;
          postsScheduledToday = 0;
        }
      }

      // Generate Stories
      if (storiesEnabled && storiesPerInfluencer > 0) {
        for (let i = 0; i < storiesPerInfluencer; i++) {
          const dayKey = addDays(campaignStartDate, currentDayOffset);
          
          const contentResult = await generateB2CContent(
            supabase,
            campaign,
            b2cContext,
            influencer,
            persona,
            language,
            'Story',
            'Story',
            dayKey
          );

          if (contentResult.success && contentResult.content_id) {
            const scheduleResult = await scheduleContent(
              supabase,
              contentResult.content_id,
              influencer,
              timezone,
              dayKey,
              'Story',
              scheduledMinutes,
              isSandboxMode,
              autoApprove
            );

            results.push({
              influencer_id: influencer.id,
              influencer_name: influencer.name,
              content_type: 'Story',
              content_id: contentResult.content_id,
              status: scheduleResult.success ? 'scheduled' : 'generated',
              scheduled_at: scheduleResult.scheduled_at,
              day_key: dayKey
            });
          }
        }
      }

      // Update campaign_influencer status
      await supabase
        .from('campaign_influencers')
        .update({ 
          status: 'approved',
          content_generated_at: new Date().toISOString(),
          approved_at: new Date().toISOString()
        })
        .eq('campaign_id', campaign_id)
        .eq('influencer_id', influencer.id);

      // Log activity
      await supabase.from('activity_logs').insert({
        influencer_id: influencer.id,
        event_type: 'ContentGenerated',
        message: `B2C campaign content rolled out: ${campaign.name}`,
        payload: { 
          campaign_id, 
          campaign_type: 'B2C',
          sandbox_mode: isSandboxMode,
          content_count: results.filter(r => r.influencer_id === influencer.id && r.status !== 'failed').length
        }
      });
    }

    // Update campaign status
    await supabase
      .from('campaigns')
      .update({
        status: 'Active',
        approved_at: new Date().toISOString()
      })
      .eq('id', campaign_id);

    // Update simulated metrics if in sandbox mode
    if (isSandboxMode) {
      await updateSimulatedCampaignMetrics(supabase, campaign_id, results);
    }

    console.log(`[b2c-rollout] Completed. Total results: ${results.length}`);

    return new Response(JSON.stringify({
      success: true,
      campaign_id,
      sandbox_mode: isSandboxMode,
      results,
      summary: {
        total: results.length,
        scheduled: results.filter(r => r.status === 'scheduled').length,
        generated: results.filter(r => r.status === 'generated').length,
        failed: results.filter(r => r.status === 'failed').length,
        skipped: results.filter(r => r.status === 'skipped').length
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('[b2c-rollout] Error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      success: false
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

// Build B2C context from campaign data
function buildB2CContext(campaign: any): string {
  const companyImages = Array.isArray(campaign.b2c_company_images) 
    ? campaign.b2c_company_images.length + ' images uploaded' 
    : 'No images';
  
  const externalLinks = Array.isArray(campaign.b2c_external_links)
    ? campaign.b2c_external_links.map((l: any) => l.url || l).join(', ')
    : 'No links';

  return `
B2C SELF-SERVICE CAMPAIGN CONTEXT:

COMPANY/PRODUCT/SERVICE DESCRIPTION:
${campaign.b2c_company_description || 'Not provided'}

CAMPAIGN PROMPT:
${campaign.campaign_prompt || 'Not provided'}

ADDITIONAL CONTEXT:
- Brand Name: ${campaign.brand_name || 'Not specified'}
- Brand Description: ${campaign.brand_description || 'From company description'}
- Segment: ${campaign.brand_segment || 'Not specified'}
- Target Audience: ${campaign.target_audience || 'Not specified'}
- Tone: ${campaign.brand_tone || 'Authentic'}
- CTA: ${campaign.cta || 'Not specified'}
- Key Messages: ${campaign.key_messages || 'Not specified'}
- Do NOT say: ${campaign.do_not_say || 'Nothing specific'}
- Reference Images: ${companyImages}
- External Links: ${externalLinks}
- Strategic Notes: ${campaign.strategic_notes || 'None'}

CRITICAL RULES:
- Use ONLY information provided above
- NEVER invent claims, features, or benefits not mentioned
- Keep content authentic and human
- Adapt message to each influencer's unique voice and niche
`.trim();
}

// Generate B2C content adapted to influencer persona
async function generateB2CContent(
  supabase: any,
  campaign: any,
  b2cContext: string,
  influencer: any,
  persona: any,
  language: string,
  type: 'FeedPost' | 'Story' | 'VideoShort',
  format: string,
  dayKey: string
): Promise<{ success: boolean; content_id?: string; error?: string }> {
  
  const isVideo = type === 'VideoShort' || format === 'ReelVideo';
  const isStory = type === 'Story';

  const contentPrompt = `You are creating Instagram ${isVideo ? 'Reel/Video' : isStory ? 'Story' : 'Feed Post'} content.

${b2cContext}

INFLUENCER TO ADAPT FOR:
Name: ${influencer.name}
Handle: @${influencer.handle}
Niche: ${influencer.niche}
Tone: ${influencer.tone || 'Authentic'}
${persona?.voice_style ? `Voice Style: ${persona.voice_style}` : ''}
${persona?.content_pillars ? `Content Pillars: ${JSON.stringify(persona.content_pillars)}` : ''}
${persona?.do_list ? `DO: ${persona.do_list}` : ''}
${persona?.dont_list ? `DON'T: ${persona.dont_list}` : ''}

ADAPTATION RULES:
- ${campaign.use_influencer_name_in_text ? 'You CAN use the influencer\'s name naturally' : 'Do NOT mention the influencer\'s name'}
- Language: ${language}
- Merge brand message with influencer's authentic voice
- Content must feel native to influencer's usual posts
- Never sound robotic, scripted, or AI-generated
- Connect brand naturally with influencer's niche (${influencer.niche})
${isVideo ? '- Include compelling 3-second hook for video opening' : ''}
${isStory ? '- Keep it concise and punchy for Story format' : ''}

Generate JSON:
{
  "topic": "Angle connecting brand with ${influencer.niche} niche",
  "hook_a": "Attention hook (max 80 chars)",
  "hook_b": "Alternative hook (max 80 chars)",
  "caption_v1": "Short ${isStory ? 'story text' : 'caption'} (max 180 chars)",
  "caption_v2": "Medium caption (max 420 chars)",
  "caption_v3": "Long caption (max 800 chars)",
  "hashtags": "5-10 relevant hashtags",
  "cta": "Call to action in influencer's voice",
  "media_prompt": "Visual description for ${isVideo ? 'video' : 'image'} - focus on ${influencer.niche} aesthetic"
}`;

  try {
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
      console.error(`[b2c-rollout] AI error for ${influencer.name}: ${contentResponse.status}`);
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
      console.error('[b2c-rollout] Failed to parse content:', e);
      return { success: false, error: 'Failed to parse AI response' };
    }

    // Adjust media prompt
    let mediaPrompt = generatedContent.media_prompt || `Instagram content about ${generatedContent.topic}`;
    if (campaign.use_influencer_in_art && influencer.identity_descriptor) {
      mediaPrompt = `${mediaPrompt}. Feature the creator: ${influencer.identity_descriptor}`;
    } else if (!campaign.use_influencer_in_art) {
      mediaPrompt = `${mediaPrompt}. Do NOT include any person or face.`;
    }

    // Create content item
    const { data: contentItem, error: contentError } = await supabase
      .from('content_items')
      .insert({
        influencer_id: influencer.id,
        campaign_id: campaign.id,
        type: type,
        format: format,
        format_type: format,
        source_type: 'B2C_Campaign',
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
        visual_asset_type: type === 'VideoShort' ? 'Video' : 'Image',
        includes_creator_face: campaign.use_influencer_in_art || false,
        day_key: dayKey,
      })
      .select()
      .single();

    if (contentError) {
      console.error('[b2c-rollout] Failed to create content:', contentError);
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
    console.error('[b2c-rollout] Content generation error:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

// Schedule content with smart distribution
async function scheduleContent(
  supabase: any,
  contentId: string,
  influencer: any,
  timezone: string,
  dayKey: string,
  contentType: 'FeedPost' | 'Story' | 'VideoShort',
  scheduledMinutes: Set<string>,
  isSandboxMode: boolean,
  autoApprove: boolean
): Promise<{ success: boolean; scheduled_at?: string }> {
  
  const window = POSTING_WINDOWS[contentType] || POSTING_WINDOWS.FeedPost;
  const windowStart = influencer.posting_window_start || window.start;
  const windowEnd = influencer.posting_window_end || window.end;

  let scheduledAt: string | null = null;
  let attempts = 0;
  let expandedWindow = { start: windowStart, end: windowEnd };

  while (!scheduledAt && attempts < 20) {
    const timeStr = getRandomTimeInWindow(expandedWindow.start, expandedWindow.end);
    const candidateDateTime = createScheduledDateTime(dayKey, timeStr, timezone);
    const candidateDate = new Date(candidateDateTime);
    const key = `${dayKey}-${candidateDate.getHours()}-${candidateDate.getMinutes()}`;

    if (!scheduledMinutes.has(key)) {
      scheduledAt = candidateDateTime;
      scheduledMinutes.add(key);
    } else {
      attempts++;
      if (attempts === 10) {
        // Expand window
        const [startHour] = expandedWindow.start.split(':').map(Number);
        const [endHour] = expandedWindow.end.split(':').map(Number);
        expandedWindow.start = `${Math.max(6, startHour - 1).toString().padStart(2, '0')}:00`;
        expandedWindow.end = `${Math.min(23, endHour + 1).toString().padStart(2, '0')}:00`;
      }
    }
  }

  if (scheduledAt) {
    // In sandbox mode, we schedule but don't actually publish
    const updateData: any = {
      status: autoApprove ? 'Scheduled' : 'Approved',
      scheduled_at: scheduledAt,
      scheduled_window_start: windowStart,
      scheduled_window_end: windowEnd,
      timezone: timezone,
    };

    if (autoApprove) {
      updateData.approval_status = 'AutoApproved';
    }

    // In sandbox mode, also update simulated publish status
    if (isSandboxMode) {
      updateData.publish_pipeline_status = 'ReadyToSend';
    }

    await supabase
      .from('content_items')
      .update(updateData)
      .eq('id', contentId);

    return { success: true, scheduled_at: scheduledAt };
  }

  return { success: false };
}

// Update simulated campaign metrics
async function updateSimulatedCampaignMetrics(
  supabase: any,
  campaignId: string,
  results: any[]
): Promise<void> {
  const successfulResults = results.filter(r => r.status !== 'failed' && r.status !== 'skipped');
  const influencerIds = [...new Set(successfulResults.map(r => r.influencer_id))];

  // Get simulated metrics for involved influencers
  const { data: simulatedMetrics } = await supabase
    .from('influencer_simulated_metrics')
    .select('*')
    .in('influencer_id', influencerIds);

  if (!simulatedMetrics || simulatedMetrics.length === 0) return;

  // Aggregate metrics
  const totalReach = simulatedMetrics.reduce((sum: number, m: any) => sum + (m.avg_reach_simulated || 0), 0);
  const totalViews = simulatedMetrics.reduce((sum: number, m: any) => sum + (m.avg_views_simulated || 0), 0);
  const avgEngagement = simulatedMetrics.reduce((sum: number, m: any) => sum + (m.engagement_rate_simulated || 0), 0) / simulatedMetrics.length;

  // Create or update campaign metrics
  const postsCount = successfulResults.filter(r => r.content_type === 'FeedPost').length;
  const reelsCount = successfulResults.filter(r => r.content_type === 'VideoShort').length;
  const storiesCount = successfulResults.filter(r => r.content_type === 'Story').length;

  await supabase.from('campaign_metrics').upsert({
    campaign_id: campaignId,
    platform: 'instagram',
    content_generated: successfulResults.length,
    posts_published: postsCount,
    reels_published: reelsCount,
    stories_published: storiesCount,
    reach: Math.round(totalReach * (0.7 + Math.random() * 0.3)), // Add variance
    impressions: Math.round(totalReach * (1.2 + Math.random() * 0.4)),
    engagement_rate: avgEngagement,
    last_synced_at: new Date().toISOString()
  }, {
    onConflict: 'campaign_id,platform'
  });

  console.log(`[b2c-rollout] Updated simulated campaign metrics`);
}
