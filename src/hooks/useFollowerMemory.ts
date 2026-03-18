import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FollowerMemory, RelationshipStatus } from "@/types/influencerBrain";
import { toast } from "sonner";

export function useFollowerMemory(influencerId: string, options?: {
  limit?: number;
  orderBy?: 'engagement_score' | 'last_interaction_at' | 'first_seen_at';
  relationshipStatus?: RelationshipStatus;
}) {
  const { limit = 50, orderBy = 'engagement_score', relationshipStatus } = options || {};

  return useQuery({
    queryKey: ["follower-memory", influencerId, { orderBy, relationshipStatus, limit }],
    queryFn: async () => {
      let query = supabase
        .from("follower_memory")
        .select("*")
        .eq("influencer_id", influencerId)
        .order(orderBy, { ascending: false })
        .limit(limit);

      if (relationshipStatus) {
        query = query.eq("relationship_status", relationshipStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as FollowerMemory[];
    },
    enabled: !!influencerId,
  });
}

export function useFollowerByUsername(influencerId: string, username: string) {
  return useQuery({
    queryKey: ["follower-memory", influencerId, "username", username],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follower_memory")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("external_username", username)
        .maybeSingle();

      if (error) throw error;
      return data as FollowerMemory | null;
    },
    enabled: !!influencerId && !!username,
  });
}

export function useUpsertFollower() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      externalUserId,
      data,
    }: {
      influencerId: string;
      externalUserId: string;
      data: Partial<Omit<FollowerMemory, 'id' | 'influencer_id' | 'external_user_id' | 'first_seen_at' | 'updated_at'>>;
    }) => {
      const { data: result, error } = await supabase
        .from("follower_memory")
        .upsert({
          influencer_id: influencerId,
          external_user_id: externalUserId,
          ...data,
        }, {
          onConflict: 'influencer_id,external_user_id'
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ 
        queryKey: ["follower-memory", data.influencer_id] 
      });
    },
    onError: (error) => {
      console.error("Erro ao atualizar seguidor:", error);
    },
  });
}

export function useUpdateFollowerEngagement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      followerId,
      influencerId,
      incrementInteractions = 1,
    }: {
      followerId: string;
      influencerId: string;
      incrementInteractions?: number;
    }) => {
      // Primeiro busca o atual
      const { data: current, error: fetchError } = await supabase
        .from("follower_memory")
        .select("total_interactions, engagement_score")
        .eq("id", followerId)
        .single();

      if (fetchError) throw fetchError;

      const newTotal = (current.total_interactions || 0) + incrementInteractions;
      // Engajamento score simples: total de interações (pode ser refinado)
      const newScore = Math.min(100, newTotal);

      const { error } = await supabase
        .from("follower_memory")
        .update({
          total_interactions: newTotal,
          engagement_score: newScore,
          last_interaction_at: new Date().toISOString(),
        })
        .eq("id", followerId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ 
        queryKey: ["follower-memory", influencerId] 
      });
    },
    onError: (error) => {
      console.error("Erro ao atualizar engajamento:", error);
    },
  });
}

export function useTopEngagedFollowers(influencerId: string, limit = 10) {
  return useFollowerMemory(influencerId, { 
    limit, 
    orderBy: 'engagement_score' 
  });
}

export function usePotentialCollaborators(influencerId: string) {
  return useQuery({
    queryKey: ["follower-memory", influencerId, "collaborators"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follower_memory")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("is_potential_collaborator", true)
        .order("engagement_score", { ascending: false });

      if (error) throw error;
      return data as FollowerMemory[];
    },
    enabled: !!influencerId,
  });
}

export function useFollowerStats(influencerId: string) {
  return useQuery({
    queryKey: ["follower-stats", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follower_memory")
        .select("relationship_status, is_verified, is_brand, is_potential_collaborator, engagement_score")
        .eq("influencer_id", influencerId);

      if (error) throw error;

      const stats = {
        total: data.length,
        verified: data.filter(f => f.is_verified).length,
        brands: data.filter(f => f.is_brand).length,
        potentialCollaborators: data.filter(f => f.is_potential_collaborator).length,
        avgEngagement: data.length > 0 
          ? Math.round(data.reduce((sum, f) => sum + (f.engagement_score || 0), 0) / data.length)
          : 0,
        byRelationship: {} as Record<string, number>,
      };

      data.forEach(follower => {
        const status = follower.relationship_status || 'unknown';
        stats.byRelationship[status] = (stats.byRelationship[status] || 0) + 1;
      });

      return stats;
    },
    enabled: !!influencerId,
  });
}
