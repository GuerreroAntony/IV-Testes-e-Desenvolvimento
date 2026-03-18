import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getTodayKey } from "@/lib/dateUtils";

export interface DiagnosticsResult {
  module: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  details: string;
  affectedRecords?: string[];
  lastChecked: string;
}

export interface DiagnosticsRun {
  id: string;
  run_at: string;
  summary_status: string;
  results_json: DiagnosticsResult[];
  created_at: string;
}

export function useDiagnosticsRuns() {
  return useQuery({
    queryKey: ["diagnostics-runs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("diagnostics_runs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return (data || []).map(run => ({
        ...run,
        results_json: (run.results_json || []) as unknown as DiagnosticsResult[],
      })) as DiagnosticsRun[];
    },
  });
}

export function useSaveDiagnosticsRun() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (results: DiagnosticsResult[]) => {
      const summaryStatus = results.some(r => r.status === 'FAIL') 
        ? 'FAIL' 
        : results.some(r => r.status === 'WARN') 
          ? 'WARN' 
          : 'PASS';

      const { data, error } = await supabase
        .from("diagnostics_runs")
        .insert({
          summary_status: summaryStatus,
          results_json: results as any,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["diagnostics-runs"] });
    },
  });
}

export function useRunSchemaCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const requiredTables = [
        'influencers', 'personas', 'content_items', 'campaigns', 
        'safety_rules', 'activity_logs', 'settings'
      ];

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';

      for (const table of requiredTables) {
        try {
          const { error } = await supabase.from(table as any).select('*').limit(1);
          if (error) {
            results.push(`❌ ${table}: ${error.message}`);
            status = 'FAIL';
          } else {
            results.push(`✓ ${table}`);
          }
        } catch (e) {
          results.push(`❌ ${table}: Not found`);
          status = 'FAIL';
        }
      }

      // Check required fields
      const fieldChecks = await checkRequiredFields();
      if (fieldChecks.missingFields.length > 0) {
        status = fieldChecks.critical ? 'FAIL' : 'WARN';
        results.push(...fieldChecks.missingFields);
      }

      return {
        module: 'Database Schema',
        status,
        details: results.join('\n'),
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

async function checkRequiredFields() {
  const missingFields: string[] = [];
  let critical = false;

  // Check influencers
  const { data: influencer } = await supabase.from('influencers').select('*').limit(1).maybeSingle();
  if (influencer) {
    const requiredInfluencerFields = ['name', 'handle', 'niche', 'status', 'language'];
    for (const field of requiredInfluencerFields) {
      if (!(field in influencer)) {
        missingFields.push(`⚠️ influencers missing field: ${field}`);
      }
    }
  }

  // Check content_items
  const { data: contentItem } = await supabase.from('content_items').select('*').limit(1).maybeSingle();
  if (contentItem) {
    const requiredContentFields = ['influencer_id', 'type', 'status', 'day_key', 'language'];
    for (const field of requiredContentFields) {
      if (!(field in contentItem)) {
        missingFields.push(`⚠️ content_items missing field: ${field}`);
        critical = true;
      }
    }
  }

  return { missingFields, critical };
}

export function useRunSeedCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const { data: influencers, error } = await supabase
        .from('influencers')
        .select('id, name, handle');

      if (error) {
        return {
          module: 'Seed Data',
          status: 'FAIL',
          details: `Error fetching influencers: ${error.message}`,
          lastChecked: new Date().toISOString(),
        };
      }

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';

      if (!influencers || influencers.length < 5) {
        status = 'WARN';
        results.push(`⚠️ Only ${influencers?.length || 0} influencers found (expected 5+)`);
      } else {
        results.push(`✓ ${influencers.length} influencers found`);
      }

      // Check unique handles
      const handles = influencers?.map(i => i.handle) || [];
      const uniqueHandles = new Set(handles);
      if (handles.length !== uniqueHandles.size) {
        status = 'FAIL';
        results.push('❌ Duplicate handles found');
      } else {
        results.push('✓ All handles are unique');
      }

      return {
        module: 'Seed Data',
        status,
        details: results.join('\n'),
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunPersonaCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const { data: influencers } = await supabase
        .from('influencers')
        .select('id, name, handle, status')
        .eq('status', 'Active');

      const { data: personas } = await supabase
        .from('personas')
        .select('influencer_id, language');

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
      const missingPersonas: string[] = [];

      for (const influencer of influencers || []) {
        const persona = personas?.find(p => p.influencer_id === influencer.id);
        if (!persona) {
          missingPersonas.push(influencer.handle);
          status = 'WARN';
        } else if (!persona.language) {
          results.push(`⚠️ ${influencer.handle}: Persona missing language`);
          status = 'WARN';
        }
      }

      if (missingPersonas.length > 0) {
        results.push(`❌ Missing personas for: ${missingPersonas.join(', ')}`);
      } else {
        results.push(`✓ All ${influencers?.length || 0} active influencers have personas`);
      }

      return {
        module: 'Persona Engine',
        status,
        details: results.join('\n'),
        affectedRecords: missingPersonas,
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunContentCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const today = getTodayKey();

      const { data: influencers } = await supabase
        .from('influencers')
        .select('id, handle')
        .eq('status', 'Active');

      const { data: todayContent } = await supabase
        .from('content_items')
        .select('*')
        .eq('day_key', today);

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
      const missingContent: string[] = [];

      for (const influencer of influencers || []) {
        const feedPosts = todayContent?.filter(
          c => c.influencer_id === influencer.id && c.type === 'FeedPost' && c.status !== 'Failed'
        ) || [];
        const stories = todayContent?.filter(
          c => c.influencer_id === influencer.id && c.type === 'Story' && c.status !== 'Failed'
        ) || [];

        if (feedPosts.length === 0) {
          missingContent.push(`${influencer.handle} (FeedPost)`);
          status = 'WARN';
        }
        if (stories.length === 0) {
          missingContent.push(`${influencer.handle} (Story)`);
        }

        // Check duplicates
        if (feedPosts.length > 1) {
          results.push(`⚠️ ${influencer.handle}: ${feedPosts.length} FeedPosts for today`);
          status = 'WARN';
        }
      }

      if (missingContent.length > 0) {
        results.push(`⚠️ Missing content: ${missingContent.join(', ')}`);
      } else {
        results.push(`✓ All active influencers have content for today`);
      }

      results.push(`📊 Total today: ${todayContent?.length || 0} items`);

      return {
        module: 'Content Factory',
        status,
        details: results.join('\n'),
        affectedRecords: missingContent,
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunSchedulerCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const today = getTodayKey();

      const { data: scheduledItems } = await supabase
        .from('content_items')
        .select('id, scheduled_at, influencer_id, publish_pipeline_status')
        .eq('status', 'Scheduled')
        .gte('scheduled_at', `${today}T00:00:00`)
        .lte('scheduled_at', `${today}T23:59:59`);

      const { data: readyToSendItems } = await supabase
        .from('content_items')
        .select('id')
        .eq('day_key', today)
        .eq('publish_pipeline_status', 'ReadyToSend');

      const { data: pausedInfluencers } = await supabase
        .from('influencers')
        .select('id, handle')
        .eq('status', 'Paused');

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';

      results.push(`📅 ${scheduledItems?.length || 0} items scheduled for today`);
      results.push(`🚀 ${readyToSendItems?.length || 0} items ReadyToSend`);

      // PASS if ReadyToSend > 0
      if (readyToSendItems && readyToSendItems.length > 0) {
        results.push('✓ Pipeline active: items ready for publishing');
      } else {
        status = 'WARN';
        results.push('⚠️ No items ReadyToSend');
      }

      // Check for collisions (same minute)
      const scheduledMinutes = new Map<string, string[]>();
      for (const item of scheduledItems || []) {
        if (item.scheduled_at) {
          const minute = item.scheduled_at.substring(0, 16);
          if (!scheduledMinutes.has(minute)) {
            scheduledMinutes.set(minute, []);
          }
          scheduledMinutes.get(minute)!.push(item.id);
        }
      }

      const collisions = Array.from(scheduledMinutes.entries()).filter(([_, ids]) => ids.length > 1);
      if (collisions.length > 0) {
        status = 'FAIL';
        results.push(`❌ ${collisions.length} time collision(s) found`);
      } else {
        results.push('✓ No time collisions');
      }

      // Check paused influencers don't have scheduled items
      const pausedIds = new Set(pausedInfluencers?.map(p => p.id) || []);
      const pausedScheduled = scheduledItems?.filter(s => pausedIds.has(s.influencer_id)) || [];
      if (pausedScheduled.length > 0) {
        status = 'WARN';
        results.push(`⚠️ ${pausedScheduled.length} scheduled items for paused influencers`);
      } else {
        results.push('✓ Paused influencers have no scheduled items');
      }

      return {
        module: 'Scheduler',
        status,
        details: results.join('\n'),
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunLanguageCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const { data: settings } = await supabase
        .from('settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      const { data: influencers } = await supabase
        .from('influencers')
        .select('id, handle, language');

      const { data: contentItems } = await supabase
        .from('content_items')
        .select('id, language, influencer_id')
        .is('language', null);

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';

      if (!settings) {
        status = 'FAIL';
        results.push('❌ Settings not found - create default settings');
      } else {
        results.push(`✓ Platform language: ${settings.platform_language}`);
        results.push(`✓ Default influencer language: ${settings.default_influencer_language}`);
      }

      // Check influencers without language
      const noLangInfluencers = influencers?.filter(i => !i.language) || [];
      if (noLangInfluencers.length > 0) {
        results.push(`⚠️ ${noLangInfluencers.length} influencers without explicit language (using default)`);
      }

      // Check content items without language
      if (contentItems && contentItems.length > 0) {
        status = 'WARN';
        results.push(`⚠️ ${contentItems.length} content items missing language`);
      } else {
        results.push('✓ All content items have language set');
      }

      return {
        module: 'Language System',
        status,
        details: results.join('\n'),
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunLogsCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const { data: recentLogs, error } = await supabase
        .from('activity_logs')
        .select('id, event_type, created_at, payload')
        .gte('created_at', yesterday.toISOString())
        .order('created_at', { ascending: false });

      if (error) {
        return {
          module: 'Logs & Auditability',
          status: 'FAIL',
          details: `Error: ${error.message}`,
          lastChecked: new Date().toISOString(),
        };
      }

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';

      results.push(`📝 ${recentLogs?.length || 0} logs in last 24h`);

      // Check if Master Runner ran in last 24h
      const masterRunnerLogs = recentLogs?.filter(log => {
        const payload = log.payload as any;
        return payload?.action === 'MasterRunnerCompleted' || payload?.action === 'MasterRunnerStarted';
      }) || [];

      if (masterRunnerLogs.length > 0) {
        results.push('✓ Master Runner ran in last 24h');
      } else {
        status = 'WARN';
        results.push('⚠️ Master Runner has not run in last 24h');
      }

      // Group by event type
      const eventCounts = new Map<string, number>();
      for (const log of recentLogs || []) {
        const count = eventCounts.get(log.event_type) || 0;
        eventCounts.set(log.event_type, count + 1);
      }

      for (const [type, count] of eventCounts) {
        results.push(`  • ${type}: ${count}`);
      }

      if (!recentLogs || recentLogs.length === 0) {
        status = 'WARN';
        results.push('⚠️ No recent activity logs');
      }

      return {
        module: 'Logs & Auditability',
        status,
        details: results.join('\n'),
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunVisualFactoryCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const today = getTodayKey();

      const { data: influencers } = await supabase
        .from('influencers')
        .select('id, handle')
        .eq('status', 'Active');

      const { data: todayContent } = await supabase
        .from('content_items')
        .select('id, influencer_id, type, visual_status, media_prompt')
        .eq('day_key', today)
        .eq('type', 'FeedPost');

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
      const missingVisuals: string[] = [];

      for (const influencer of influencers || []) {
        const feedPosts = todayContent?.filter(
          c => c.influencer_id === influencer.id
        ) || [];

        for (const post of feedPosts) {
          if (post.media_prompt && post.visual_status !== 'VisualGenerated') {
            missingVisuals.push(`${influencer.handle}`);
            status = 'WARN';
          }
        }
      }

      const visualGenerated = todayContent?.filter(c => c.visual_status === 'VisualGenerated').length || 0;
      const totalWithPrompt = todayContent?.filter(c => c.media_prompt).length || 0;

      results.push(`📸 ${visualGenerated}/${totalWithPrompt} visuals generated for today`);

      if (missingVisuals.length > 0) {
        results.push(`⚠️ Missing visuals: ${[...new Set(missingVisuals)].join(', ')}`);
      } else if (totalWithPrompt > 0) {
        results.push('✓ All FeedPosts have visuals generated');
        status = 'PASS';
      } else {
        results.push('⚠️ No content with media prompts found');
      }

      // Check queue status - enhanced with stuck job detection
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      
      const { data: queuedJobs } = await supabase
        .from('visual_jobs')
        .select('id, status, updated_at, created_at')
        .in('status', ['Queued', 'Processing']);

      const { data: failedJobs } = await supabase
        .from('visual_jobs')
        .select('id')
        .eq('status', 'Failed');

      // Check for stuck queued jobs (queued > 10 minutes)
      const stuckQueuedJobs = queuedJobs?.filter(
        j => j.status === 'Queued' && j.created_at < tenMinutesAgo
      ) || [];
      
      // Check for stuck processing jobs (processing > 10 minutes)
      const stuckProcessingJobs = queuedJobs?.filter(
        j => j.status === 'Processing' && j.updated_at < tenMinutesAgo
      ) || [];

      results.push(`📋 Queue: ${queuedJobs?.length || 0} pending, ${failedJobs?.length || 0} failed`);

      // FAIL if queued jobs stuck for more than 10 minutes
      if (stuckQueuedJobs.length > 0) {
        status = 'FAIL';
        results.push(`🚨 STUCK: ${stuckQueuedJobs.length} job(s) queued for more than 10 minutes`);
      }

      // WARN if processing jobs stuck for more than 10 minutes
      if (stuckProcessingJobs.length > 0) {
        if (status !== 'FAIL') status = 'WARN';
        results.push(`⚠️ ${stuckProcessingJobs.length} job(s) processing for more than 10 minutes`);
      }

      // If nothing stuck, confirm queue is healthy
      if (stuckQueuedJobs.length === 0 && stuckProcessingJobs.length === 0 && (queuedJobs?.length || 0) === 0) {
        results.push('✓ Queue is healthy - no stuck jobs');
      }

      return {
        module: 'Visual Factory',
        status,
        details: results.join('\n'),
        affectedRecords: [...new Set(missingVisuals)],
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunCostControlsCheck() {
  return useMutation({
    mutationFn: async (): Promise<DiagnosticsResult> => {
      const today = getTodayKey();

      // Get settings
      const { data: settings } = await supabase
        .from("settings")
        .select("economy_mode, max_caption_chars_short, max_caption_chars_medium")
        .limit(1)
        .maybeSingle();

      const economyMode = settings?.economy_mode !== false;
      const maxShort = settings?.max_caption_chars_short || 180;
      const maxMedium = settings?.max_caption_chars_medium || 420;

      // Get today's content items
      const { data: todayContent } = await supabase
        .from("content_items")
        .select("id, caption_v1, caption_target_chars, format, influencer_id")
        .eq("day_key", today);

      const results: string[] = [];
      let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
      const exceededIds: string[] = [];

      // Check economy mode
      if (economyMode) {
        results.push("✓ Economy Mode is ACTIVE (saving credits)");
      } else {
        results.push("⚠️ Economy Mode is OFF (full text generation)");
        status = 'WARN';
      }

      // Check caption limits
      for (const item of todayContent || []) {
        if (item.caption_v1 && item.caption_target_chars) {
          if (item.caption_v1.length > item.caption_target_chars) {
            exceededIds.push(item.id);
            status = 'WARN';
          }
        }
      }

      if (exceededIds.length > 0) {
        results.push(`⚠️ ${exceededIds.length} items exceed caption limits`);
      } else {
        results.push(`✓ All ${todayContent?.length || 0} items within caption limits`);
      }

      // Show format distribution
      const formatCounts = new Map<string, number>();
      for (const item of todayContent || []) {
        const format = item.format || 'Unknown';
        formatCounts.set(format, (formatCounts.get(format) || 0) + 1);
      }

      if (formatCounts.size > 0) {
        results.push("📊 Format distribution:");
        for (const [format, count] of formatCounts) {
          results.push(`  • ${format}: ${count}`);
        }
      }

      return {
        module: 'Cost Controls',
        status,
        details: results.join('\n'),
        affectedRecords: exceededIds,
        lastChecked: new Date().toISOString(),
      };
    },
  });
}

export function useRunDailyRunner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('daily-runner', {
        body: {},
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
      queryClient.invalidateQueries({ queryKey: ["personas"] });
      
      const stats = data?.stats;
      if (stats) {
        toast.success(
          `Daily Runner: ${stats.feedposts_created} FeedPosts, ${stats.stories_created} Stories created`
        );
      }
    },
    onError: (error) => {
      toast.error(`Daily Runner failed: ${error.message}`);
    },
  });
}

export function useGenerateTodayContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('daily-runner', {
        body: {},
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
    },
    onError: (error) => {
      toast.error(`Content generation failed: ${error.message}`);
    },
  });
}

export function useCreateTestLog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("activity_logs").insert({
        event_type: "PersonaGenerated" as any, // Using a valid event type
        message: "Diagnostics test log created",
        payload: { test: true, created_at: new Date().toISOString() },
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
      toast.success("Test log created");
    },
    onError: (error) => {
      toast.error(`Failed to create test log: ${error.message}`);
    },
  });
}
