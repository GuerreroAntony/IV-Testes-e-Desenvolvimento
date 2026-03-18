import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getTodayKey } from "@/lib/dateUtils";
import { VisualJob, VisualJobWithDetails, ContentItemWithVisual } from "@/types/visualFactory";

export function useVisualJobs() {
  return useQuery({
    queryKey: ["visual-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visual_jobs")
        .select(`
          *,
          influencer:influencers(handle, name),
          content_item:content_items(id, type, topic, media_prompt, status, visual_status, visual_asset_url, day_key)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as VisualJobWithDetails[];
    },
  });
}

export function useContentItemsForVisual(period: 'today' | 'week') {
  return useQuery({
    queryKey: ["content-items-visual", period],
    queryFn: async () => {
      const todayKey = getTodayKey();
      
      // Calculate date range
      const today = new Date();
      const dates: string[] = [todayKey];
      
      if (period === 'week') {
        for (let i = 1; i <= 6; i++) {
          const nextDate = new Date(today);
          nextDate.setDate(today.getDate() + i);
          const year = nextDate.getFullYear();
          const month = String(nextDate.getMonth() + 1).padStart(2, '0');
          const day = String(nextDate.getDate()).padStart(2, '0');
          dates.push(`${year}-${month}-${day}`);
        }
      }

      const { data, error } = await supabase
        .from("content_items")
        .select(`
          *,
          influencer:influencers(handle, name, status, risk_level)
        `)
        .in("day_key", dates)
        .in("status", ["Draft", "Approved"])
        .not("media_prompt", "is", null)
        .in("visual_status", ["None", "VisualFailed"])
        .order("created_at", { ascending: false });

      if (error) throw error;
      
      // Filter for active influencers
      const filtered = (data as any[]).filter(item => item.influencer?.status === 'Active');
      return filtered as ContentItemWithVisual[];
    },
  });
}

export function useQueueVisualsForToday() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('process-visual-queue', {
        body: { action: 'queue', period: 'today' }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success(`Queued ${data?.queued || 0} items for visual generation`);
    },
    onError: (error) => {
      toast.error("Failed to queue visuals");
      console.error(error);
    },
  });
}

export function useQueueVisualsForWeek() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('process-visual-queue', {
        body: { action: 'queue', period: 'week' }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success(`Queued ${data?.queued || 0} items for visual generation`);
    },
    onError: (error) => {
      toast.error("Failed to queue visuals");
      console.error(error);
    },
  });
}

export function useProcessQueueNow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('process-visual-queue', {
        body: { action: 'process' }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success(`Processed ${data?.processed || 0} visual jobs`);
    },
    onError: (error) => {
      toast.error("Failed to process queue");
      console.error(error);
    },
  });
}

export function useRetryFailed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('process-visual-queue', {
        body: { action: 'retry' }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success(`Retried ${data?.retried || 0} failed jobs`);
    },
    onError: (error) => {
      toast.error("Failed to retry jobs");
      console.error(error);
    },
  });
}

export function useForceProcessQueue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('visual-queue-worker');

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["content-items-visual"] });
      toast.success(`Processed ${data?.succeeded || 0} jobs successfully`);
    },
    onError: (error) => {
      toast.error("Failed to force process queue");
      console.error(error);
    },
  });
}

export function useRunWatchdog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('visual-queue-watchdog');

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      if (data?.recovered > 0) {
        toast.success(`Recovered ${data.recovered} stuck jobs`);
      } else {
        toast.info("No stuck jobs found");
      }
    },
    onError: (error) => {
      toast.error("Failed to run watchdog");
      console.error(error);
    },
  });
}

export function usePauseVisualFactory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("settings")
        .update({ visual_factory_enabled: false })
        .eq("id", "global");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Fábrica visual pausada");
    },
    onError: (error) => {
      toast.error("Falha ao pausar fábrica visual");
      console.error(error);
    },
  });
}

export function useResumeVisualFactory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("settings")
        .update({ visual_factory_enabled: true })
        .eq("id", "global");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Fábrica visual reativada");
    },
    onError: (error) => {
      toast.error("Falha ao reativar fábrica visual");
      console.error(error);
    },
  });
}

export function useClearVisualQueue() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Get all queued/processing jobs
      const { data: jobs, error: fetchError } = await supabase
        .from("visual_jobs")
        .select("id, content_item_id")
        .in("status", ["Queued", "Processing"]);

      if (fetchError) throw fetchError;

      if (!jobs || jobs.length === 0) {
        return { deleted: 0 };
      }

      // Get content item IDs
      const contentItemIds = jobs.map(j => j.content_item_id).filter(Boolean);

      // Delete the visual jobs first
      const { error: deleteJobsError } = await supabase
        .from("visual_jobs")
        .delete()
        .in("status", ["Queued", "Processing"]);

      if (deleteJobsError) throw deleteJobsError;

      // Delete the associated content items
      if (contentItemIds.length > 0) {
        const { error: deleteContentError } = await supabase
          .from("content_items")
          .delete()
          .in("id", contentItemIds);

        if (deleteContentError) throw deleteContentError;
      }

      return { deleted: jobs.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["content-items-visual"] });
      toast.success(`${data?.deleted || 0} jobs e conteúdos removidos`);
    },
    onError: (error) => {
      toast.error("Falha ao limpar fila");
      console.error(error);
    },
  });
}
