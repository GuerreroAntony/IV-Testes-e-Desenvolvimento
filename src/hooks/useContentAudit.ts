import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ContentAuditEntry {
  id: string;
  created_at: string;
  influencer_id: string;
  influencer_handle: string | null;
  influencer_name: string | null;
  generation_type: string;
  content_id: string | null;
  step: string;
  source_images: Record<string, any>;
  selected_base_image: string | null;
  prompt_parts: Record<string, any>;
  final_prompt: string | null;
  provider: string | null;
  model: string | null;
  seed: string | null;
  params: Record<string, any>;
  output_image_url: string | null;
  output_text: string | null;
  error: string | null;
  meta: Record<string, any>;
}

// Fetch audit entries with optional filtering
export const useContentAudits = (options?: {
  influencerId?: string;
  step?: string;
  limit?: number;
}) => {
  return useQuery({
    queryKey: ["content-audits", options],
    queryFn: async () => {
      let query = supabase
        .from("content_generation_audits")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(options?.limit || 100);

      if (options?.influencerId) {
        query = query.eq("influencer_id", options.influencerId);
      }
      if (options?.step) {
        query = query.eq("step", options.step);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ContentAuditEntry[];
    },
    staleTime: 1000 * 30, // 30 seconds
    refetchInterval: 1000 * 60, // 1 minute
  });
};

// Get unique influencers from audit entries
export const useAuditInfluencers = () => {
  return useQuery({
    queryKey: ["audit-influencers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_generation_audits")
        .select("influencer_id, influencer_handle, influencer_name")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;

      // Deduplicate by influencer_id
      const seen = new Set<string>();
      const unique: Array<{
        influencer_id: string;
        influencer_handle: string | null;
        influencer_name: string | null;
      }> = [];

      for (const row of data || []) {
        if (!seen.has(row.influencer_id)) {
          seen.add(row.influencer_id);
          unique.push(row);
        }
      }

      return unique;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
};

// Get audit stats summary
export const useAuditStats = () => {
  return useQuery({
    queryKey: ["audit-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_generation_audits")
        .select("step, influencer_id, meta, error")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;

      // Calculate stats
      const stats = {
        total: data?.length || 0,
        byStep: {} as Record<string, number>,
        byInfluencer: {} as Record<string, number>,
        withErrors: 0,
        withSimilarityAlerts: 0,
        avgTextSimilarity: 0,
        avgImageSimilarity: 0,
      };

      let textSimSum = 0;
      let textSimCount = 0;
      let imgSimSum = 0;
      let imgSimCount = 0;

      for (const row of data || []) {
        // By step
        stats.byStep[row.step] = (stats.byStep[row.step] || 0) + 1;

        // By influencer
        stats.byInfluencer[row.influencer_id] =
          (stats.byInfluencer[row.influencer_id] || 0) + 1;

        // Errors
        if (row.error) stats.withErrors++;

        // Similarity alerts
        const meta = row.meta as Record<string, any> | null;
        if (meta?.similarity_alert) stats.withSimilarityAlerts++;

        // Similarity scores
        if (typeof meta?.text_similarity_score === "number") {
          textSimSum += meta.text_similarity_score;
          textSimCount++;
        }
        if (typeof meta?.image_similarity_score === "number") {
          imgSimSum += meta.image_similarity_score;
          imgSimCount++;
        }
      }

      stats.avgTextSimilarity = textSimCount > 0 ? textSimSum / textSimCount : 0;
      stats.avgImageSimilarity = imgSimCount > 0 ? imgSimSum / imgSimCount : 0;

      return stats;
    },
    staleTime: 1000 * 30,
  });
};

// Clear old audit entries
export const useClearAuditEntries = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (olderThanHours: number = 24) => {
      const cutoff = new Date();
      cutoff.setHours(cutoff.getHours() - olderThanHours);

      const { error } = await supabase
        .from("content_generation_audits")
        .delete()
        .lt("created_at", cutoff.toISOString());

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content-audits"] });
      queryClient.invalidateQueries({ queryKey: ["audit-stats"] });
      toast.success("Audit entries cleared");
    },
    onError: (error: any) => {
      toast.error(`Failed to clear audits: ${error.message}`);
    },
  });
};
