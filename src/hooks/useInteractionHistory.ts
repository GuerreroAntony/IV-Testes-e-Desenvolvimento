import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { InteractionHistory, InteractionStatus } from "@/types/influencerBrain";
import { toast } from "sonner";

export function useInteractionHistory(influencerId: string, options?: {
  limit?: number;
  type?: string;
  status?: InteractionStatus;
}) {
  const { limit = 50, type, status } = options || {};

  return useQuery({
    queryKey: ["interaction-history", influencerId, { type, status, limit }],
    queryFn: async () => {
      let query = supabase
        .from("interaction_history")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (type) {
        query = query.eq("interaction_type", type);
      }

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as InteractionHistory[];
    },
    enabled: !!influencerId,
  });
}

export function useCreateInteractionHistory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (interaction: Omit<InteractionHistory, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from("interaction_history")
        .insert(interaction)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ 
        queryKey: ["interaction-history", data.influencer_id] 
      });
    },
    onError: (error) => {
      console.error("Erro ao registrar interação:", error);
    },
  });
}

export function useUpdateInteractionStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      interactionId,
      influencerId,
      status,
      actionTaken,
    }: {
      interactionId: string;
      influencerId: string;
      status: InteractionStatus;
      actionTaken?: string;
    }) => {
      const updateData: any = { status };
      
      if (actionTaken) {
        updateData.action_taken = actionTaken;
        updateData.action_taken_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("interaction_history")
        .update(updateData)
        .eq("id", interactionId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ 
        queryKey: ["interaction-history", influencerId] 
      });
      toast.success("Status da interação atualizado");
    },
    onError: (error) => {
      toast.error("Erro ao atualizar status");
      console.error(error);
    },
  });
}

// Hook para buscar interações pendentes
export function usePendingInteractions(influencerId: string) {
  return useInteractionHistory(influencerId, { status: 'pending', limit: 100 });
}

// Hook para estatísticas de interação
export function useInteractionStats(influencerId: string) {
  return useQuery({
    queryKey: ["interaction-stats", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interaction_history")
        .select("interaction_type, status")
        .eq("influencer_id", influencerId);

      if (error) throw error;

      const stats = {
        total: data.length,
        pending: data.filter(i => i.status === 'pending').length,
        processed: data.filter(i => i.status === 'processed').length,
        byType: {} as Record<string, number>,
      };

      data.forEach(interaction => {
        stats.byType[interaction.interaction_type] = 
          (stats.byType[interaction.interaction_type] || 0) + 1;
      });

      return stats;
    },
    enabled: !!influencerId,
  });
}
