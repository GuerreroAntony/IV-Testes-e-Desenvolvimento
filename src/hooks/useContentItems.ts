import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ContentItem, ContentStatusType } from "@/types/database";
import { toast } from "sonner";
import { useEffect, useRef, useCallback, useState } from "react";

export function useContentItems(influencerId?: string, excludeUnpaidB2C = true) {
  return useQuery({
    queryKey: ["content-items", influencerId, excludeUnpaidB2C],
    queryFn: async () => {
      let query = supabase
        .from("content_items")
        .select(`
          *,
          campaign:campaigns(id, campaign_type, status, approved_at)
        `)
        .order("created_at", { ascending: false })
        .limit(500); // Increased to ensure we capture older imported videos

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      
      // Filter out B2C campaign content that hasn't been paid/approved
      if (excludeUnpaidB2C) {
        const filtered = (data as any[]).filter(item => {
          // If no campaign, show it (organic content)
          if (!item.campaign_id || !item.campaign) return true;
          // If not B2C, show it
          if (item.campaign.campaign_type !== 'B2C') return true;
          // If B2C and approved (paid), show it
          if (item.campaign.status === 'Active' || item.campaign.approved_at) return true;
          // B2C not paid - hide it
          return false;
        });
        return filtered as ContentItem[];
      }
      
      return data as ContentItem[];
    },
  });
}

// Hook with auto-polling for new content
// IMPORTANT: Excludes content_items with campaign_id to avoid showing internal campaign assets
// Internal campaign assets live in campaign_assets table and should only appear in the Campaigns tab
export function useContentItemsWithPolling(influencerId?: string, pollingEnabled = true) {
  const queryClient = useQueryClient();
  const [newContentLoaded, setNewContentLoaded] = useState(false);
  const lastLoadedAtRef = useRef<string>(new Date().toISOString());
  
  const query = useQuery({
    queryKey: ["content-items", influencerId],
    queryFn: async () => {
      let q = supabase
        .from("content_items")
        .select(`
          id, influencer_id, type, format, status, topic, hook_a, hook_b,
          caption_v1, caption_v2, caption_v3, cta, hashtags, media_prompt,
          visual_status, visual_asset_url, visual_asset_type, visual_error, visual_locked, visual_seed, visual_provider,
          video_status, video_asset_url, video_error, video_duration_seconds, video_mode,
          video_script_text, video_scenes, voice_audio_url, voice_status,
          approval_status, needs_approval, day_key, created_at, scheduled_at, published_at,
          platform_targets, source_type, content_source, campaign_id,
          advertiser_approval_status, advertiser_approved_at,
          publish_pipeline_status, includes_creator_face, is_watermarked,
          parent_content_id, language, format_type, overlays
        `)
        // Show organic content + talking_head videos from campaigns
        .or("campaign_id.is.null,content_source.eq.talking_head")
        .order("created_at", { ascending: false })
        .limit(500);

      if (influencerId) {
        q = q.eq("influencer_id", influencerId);
      }

      const { data, error } = await q;
      if (error) {
        console.error("Error fetching content items:", error);
        throw error;
      }
      
      // Update last loaded timestamp
      lastLoadedAtRef.current = new Date().toISOString();
      
      return data as unknown as ContentItem[];
    },
    refetchInterval: (query) => {
      if (!pollingEnabled) return false;
      // Poll faster (10s) when any content has a video generating
      const hasGenerating = query.state.data?.some(
        (item: ContentItem) => item.video_status === "Generating"
      );
      return hasGenerating ? 10000 : 30000;
    },
    refetchIntervalInBackground: false, // Don't poll when tab is not visible
    retry: 3, // Retry up to 3 times on failure
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000), // Exponential backoff
    staleTime: 10000, // Data is fresh for 10 seconds
  });

  // Check for new content on refetch
  useEffect(() => {
    if (query.data && query.data.length > 0) {
      const latestCreatedAt = query.data[0]?.created_at;
      if (latestCreatedAt && latestCreatedAt > lastLoadedAtRef.current) {
        setNewContentLoaded(true);
        // Auto-hide badge after 3 seconds
        setTimeout(() => setNewContentLoaded(false), 3000);
      }
    }
  }, [query.data]);

  const dismissNewContentBadge = useCallback(() => {
    setNewContentLoaded(false);
  }, []);

  return {
    ...query,
    newContentLoaded,
    dismissNewContentBadge,
  };
}

export function useUpdateContentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ContentStatusType }) => {
      const { error } = await supabase
        .from("content_items")
        .update({ status })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success("Content status updated");
    },
    onError: (error) => {
      toast.error("Failed to update content status");
      console.error(error);
    },
  });
}

export function useCreateContentItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { influencer_id: string; type: 'FeedPost' | 'Story' | 'ReplySuggestion'; topic?: string; hook_a?: string; hook_b?: string; caption_v1?: string; caption_v2?: string; caption_v3?: string; media_prompt?: string; hashtags?: string; cta?: string }) => {
      const { error } = await supabase
        .from("content_items")
        .insert([data]);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success("Content created");
    },
    onError: (error) => {
      toast.error("Failed to create content");
      console.error(error);
    },
  });
}