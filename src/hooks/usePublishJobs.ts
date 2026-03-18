import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PublishJob {
  id: string;
  content_item_id: string;
  influencer_id: string;
  status: "Queued" | "Publishing" | "Posted" | "Failed";
  platform: string;
  platform_post_id: string | null;
  platform_permalink: string | null;
  attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export const usePublishJobs = (influencerId?: string) => {
  return useQuery({
    queryKey: ["publish-jobs", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("publish_jobs")
        .select("*")
        .order("created_at", { ascending: false });

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PublishJob[];
    },
  });
};

export const usePublishJobForContent = (contentItemId: string) => {
  return useQuery({
    queryKey: ["publish-job", contentItemId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publish_jobs")
        .select("*")
        .eq("content_item_id", contentItemId)
        .eq("platform", "instagram")
        .maybeSingle();

      if (error) throw error;
      return data as PublishJob | null;
    },
    enabled: !!contentItemId,
  });
};

export const useQueueForInstagram = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contentItemId, influencerId }: { contentItemId: string; influencerId: string }) => {
      // Check if already queued
      const { data: existing } = await supabase
        .from("publish_jobs")
        .select("id")
        .eq("content_item_id", contentItemId)
        .eq("platform", "instagram")
        .maybeSingle();

      if (existing) {
        throw new Error("Already queued for Instagram");
      }

      const { data, error } = await supabase
        .from("publish_jobs")
        .insert({
          content_item_id: contentItemId,
          influencer_id: influencerId,
          platform: "instagram",
          status: "Queued",
        })
        .select()
        .single();

      if (error) throw error;

      // Log the action
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "PublishQueued",
        message: "Content queued for Instagram publishing",
        payload: { content_item_id: contentItemId, platform: "instagram" },
      });

      return data;
    },
    onSuccess: (_, { contentItemId }) => {
      queryClient.invalidateQueries({ queryKey: ["publish-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["publish-job", contentItemId] });
      toast.success("Queued for Instagram");
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
};
