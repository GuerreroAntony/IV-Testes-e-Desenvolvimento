import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface IdentityAuditEntry {
  id: string;
  created_at: string;
  influencer_id: string;
  anchor_face_url: string;
  candidate_image_url: string;
  face_detected_anchor: boolean;
  face_detected_candidate: boolean;
  number_of_faces_detected_candidate: number;
  embedding_model_name: string | null;
  embedding_model_version: string | null;
  preprocess_steps: Record<string, any> | null;
  similarity_raw: number | null;
  similarity_final: number;
  threshold_used: number;
  feature_scores: Record<string, number> | null;
  decision: 'accepted' | 'rejected';
  rejection_reason: 'no_face' | 'multi_face' | 'low_similarity' | 'wrong_identity' | null;
  image_hash_anchor: string | null;
  image_hash_candidate: string | null;
  source_function: string | null;
  content_id: string | null;
  job_id: string | null;
  analysis_text: string | null;
}

// Fetch identity audit entries with optional filtering
export const useIdentityAudits = (options?: {
  influencerId?: string;
  decision?: 'accepted' | 'rejected';
  limit?: number;
}) => {
  return useQuery({
    queryKey: ["identity-audits", options],
    queryFn: async () => {
      let query = supabase
        .from("identity_similarity_audit")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(options?.limit || 100);

      if (options?.influencerId) {
        query = query.eq("influencer_id", options.influencerId);
      }
      if (options?.decision) {
        query = query.eq("decision", options.decision);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as IdentityAuditEntry[];
    },
    staleTime: 1000 * 30, // 30 seconds
    refetchInterval: 1000 * 60, // 1 minute
  });
};

// Get audit stats summary
export const useIdentityAuditStats = () => {
  return useQuery({
    queryKey: ["identity-audit-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("identity_similarity_audit")
        .select("decision, rejection_reason, similarity_final, influencer_id, source_function")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;

      const stats = {
        total: data?.length || 0,
        accepted: 0,
        rejected: 0,
        byRejectionReason: {} as Record<string, number>,
        byInfluencer: {} as Record<string, { accepted: number; rejected: number }>,
        bySourceFunction: {} as Record<string, number>,
        avgSimilarityAccepted: 0,
        avgSimilarityRejected: 0,
      };

      let acceptedSimSum = 0;
      let rejectedSimSum = 0;

      for (const row of data || []) {
        // Decision counts
        if (row.decision === 'accepted') {
          stats.accepted++;
          acceptedSimSum += row.similarity_final || 0;
        } else {
          stats.rejected++;
          rejectedSimSum += row.similarity_final || 0;
          
          // Rejection reasons
          const reason = row.rejection_reason || 'unknown';
          stats.byRejectionReason[reason] = (stats.byRejectionReason[reason] || 0) + 1;
        }

        // By influencer
        if (!stats.byInfluencer[row.influencer_id]) {
          stats.byInfluencer[row.influencer_id] = { accepted: 0, rejected: 0 };
        }
        if (row.decision === 'accepted') {
          stats.byInfluencer[row.influencer_id].accepted++;
        } else {
          stats.byInfluencer[row.influencer_id].rejected++;
        }

        // By source function
        const fn = row.source_function || 'unknown';
        stats.bySourceFunction[fn] = (stats.bySourceFunction[fn] || 0) + 1;
      }

      stats.avgSimilarityAccepted = stats.accepted > 0 ? acceptedSimSum / stats.accepted : 0;
      stats.avgSimilarityRejected = stats.rejected > 0 ? rejectedSimSum / stats.rejected : 0;

      return stats;
    },
    staleTime: 1000 * 30,
  });
};

// Clear old audit entries
export const useClearIdentityAudits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (olderThanHours: number = 24) => {
      const cutoff = new Date();
      cutoff.setHours(cutoff.getHours() - olderThanHours);

      const { error } = await supabase
        .from("identity_similarity_audit")
        .delete()
        .lt("created_at", cutoff.toISOString());

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["identity-audits"] });
      queryClient.invalidateQueries({ queryKey: ["identity-audit-stats"] });
      toast.success("Identity audit entries cleared");
    },
    onError: (error: any) => {
      toast.error(`Failed to clear audits: ${error.message}`);
    },
  });
};
