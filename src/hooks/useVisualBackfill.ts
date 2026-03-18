import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useVisualBackfill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (limit: number = 5) => {
      const { data, error } = await supabase.functions.invoke("visual-backfill", {
        body: { limit },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["content-items-visual"] });
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      toast.success(`Backfilled ${data?.processed || 0} items, ${data?.failed || 0} failed`);
    },
    onError: (error) => {
      toast.error("Failed to run visual backfill");
      console.error(error);
    },
  });
}

export function useQueueMissingVisuals() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Get today's date in Sao Paulo timezone
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const today = formatter.format(now);

      // Find content items from today with no visual
      const { data: items, error: fetchError } = await supabase
        .from("content_items")
        .select("id, influencer_id")
        .eq("day_key", today)
        .is("visual_asset_url", null)
        .in("visual_status", ["None", "VisualFailed", null]);

      if (fetchError) throw fetchError;

      if (!items || items.length === 0) {
        return { queued: 0 };
      }

      // Check for existing jobs
      const { data: existingJobs } = await supabase
        .from("visual_jobs")
        .select("content_item_id")
        .in("content_item_id", items.map(i => i.id))
        .in("status", ["Queued", "Processing"]);

      const existingIds = new Set(existingJobs?.map(j => j.content_item_id) || []);
      const itemsToQueue = items.filter(i => !existingIds.has(i.id));

      if (itemsToQueue.length === 0) {
        return { queued: 0, message: "All items already queued" };
      }

      // Create jobs for missing visuals
      const jobs = itemsToQueue.map(item => ({
        content_item_id: item.id,
        influencer_id: item.influencer_id,
        status: "Queued",
        provider: "LovableAI",
        attempts: 0
      }));

      const { error: insertError } = await supabase
        .from("visual_jobs")
        .insert(jobs);

      if (insertError) throw insertError;

      // Update content items
      await supabase
        .from("content_items")
        .update({ visual_status: "VisualQueued" })
        .in("id", itemsToQueue.map(i => i.id));

      return { queued: itemsToQueue.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["visual-jobs"] });
      if (data.queued === 0) {
        toast.info("No missing visuals to queue");
      } else {
        toast.success(`Queued ${data.queued} items for visual generation`);
      }
    },
    onError: (error) => {
      toast.error("Failed to queue missing visuals");
      console.error(error);
    },
  });
}

export function useBuildIdentityPack() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencerId?: string) => {
      const { data, error } = await supabase.functions.invoke("build-identity-pack", {
        body: influencerId ? { influencerId } : {},
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      toast.success(`Built identity pack for ${data?.processed || 0} influencers`);
    },
    onError: (error) => {
      toast.error("Failed to build identity pack");
      console.error(error);
    },
  });
}
