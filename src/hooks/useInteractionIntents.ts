import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  InteractionIntent, 
  CreateInteractionIntentInput, 
  PendingIntentView,
  IntentStatus,
  IntentType,
  IntentPriority 
} from "@/types/interactionIntents";
import { toast } from "sonner";

// =====================================================
// QUERIES
// =====================================================

export function useInteractionIntents(influencerId: string, options?: {
  status?: IntentStatus;
  intentType?: IntentType;
  limit?: number;
}) {
  const { status, intentType, limit = 50 } = options || {};

  return useQuery({
    queryKey: ["interaction-intents", influencerId, { status, intentType, limit }],
    queryFn: async () => {
      let query = supabase
        .from("interaction_intents")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (status) {
        query = query.eq("status", status);
      }

      if (intentType) {
        query = query.eq("intent_type", intentType);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as InteractionIntent[];
    },
    enabled: !!influencerId,
  });
}

export function usePendingIntents(influencerId?: string) {
  return useQuery({
    queryKey: ["pending-intents", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("pending_intents_view")
        .select("*");

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as PendingIntentView[];
    },
  });
}

export function useIntentById(intentId: string) {
  return useQuery({
    queryKey: ["interaction-intent", intentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interaction_intents")
        .select("*")
        .eq("id", intentId)
        .single();

      if (error) throw error;
      return data as InteractionIntent;
    },
    enabled: !!intentId,
  });
}

export function useIntentStats(influencerId: string) {
  return useQuery({
    queryKey: ["intent-stats", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interaction_intents")
        .select("status, intent_type, priority")
        .eq("influencer_id", influencerId);

      if (error) throw error;

      const stats = {
        total: data.length,
        pending: data.filter(i => i.status === 'pending').length,
        approved: data.filter(i => i.status === 'approved').length,
        executed: data.filter(i => i.status === 'executed').length,
        failed: data.filter(i => i.status === 'failed').length,
        byType: {} as Record<string, number>,
        byPriority: {} as Record<string, number>,
      };

      data.forEach(intent => {
        stats.byType[intent.intent_type] = (stats.byType[intent.intent_type] || 0) + 1;
        stats.byPriority[intent.priority] = (stats.byPriority[intent.priority] || 0) + 1;
      });

      return stats;
    },
    enabled: !!influencerId,
  });
}

// =====================================================
// MUTATIONS
// =====================================================

export function useCreateIntent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateInteractionIntentInput) => {
      const { data, error } = await supabase
        .from("interaction_intents")
        .insert({
          ...input,
          status: 'pending',
          priority: input.priority || 'medium',
          original_platform: 'instagram',
        })
        .select()
        .single();

      if (error) throw error;
      return data as InteractionIntent;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", data.influencer_id] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      queryClient.invalidateQueries({ queryKey: ["intent-stats", data.influencer_id] });
    },
    onError: (error) => {
      console.error("Erro ao criar intent:", error);
      toast.error("Erro ao criar intenção de interação");
    },
  });
}

export function useApproveIntent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentId,
      influencerId,
      finalText,
    }: {
      intentId: string;
      influencerId: string;
      finalText?: string;
    }) => {
      const updateData: any = {
        status: 'approved',
        approved_at: new Date().toISOString(),
      };

      if (finalText) {
        updateData.final_text = finalText;
      }

      const { error } = await supabase
        .from("interaction_intents")
        .update(updateData)
        .eq("id", intentId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      queryClient.invalidateQueries({ queryKey: ["intent-stats", influencerId] });
      toast.success("Intenção aprovada");
    },
    onError: (error) => {
      toast.error("Erro ao aprovar intenção");
      console.error(error);
    },
  });
}

export function useCancelIntent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentId,
      influencerId,
    }: {
      intentId: string;
      influencerId: string;
    }) => {
      const { error } = await supabase
        .from("interaction_intents")
        .update({ status: 'cancelled' })
        .eq("id", intentId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      queryClient.invalidateQueries({ queryKey: ["intent-stats", influencerId] });
      toast.success("Intenção cancelada");
    },
    onError: (error) => {
      toast.error("Erro ao cancelar intenção");
      console.error(error);
    },
  });
}

export function useUpdateIntentText() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentId,
      influencerId,
      text,
      isFinal = false,
    }: {
      intentId: string;
      influencerId: string;
      text: string;
      isFinal?: boolean;
    }) => {
      const updateData = isFinal 
        ? { final_text: text }
        : { suggested_text: text };

      const { error } = await supabase
        .from("interaction_intents")
        .update(updateData)
        .eq("id", intentId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
    },
    onError: (error) => {
      toast.error("Erro ao atualizar texto");
      console.error(error);
    },
  });
}

export function useUpdateIntentPriority() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentId,
      influencerId,
      priority,
    }: {
      intentId: string;
      influencerId: string;
      priority: IntentPriority;
    }) => {
      const { error } = await supabase
        .from("interaction_intents")
        .update({ priority })
        .eq("id", intentId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      toast.success("Prioridade atualizada");
    },
    onError: (error) => {
      toast.error("Erro ao atualizar prioridade");
      console.error(error);
    },
  });
}

// =====================================================
// BULK OPERATIONS
// =====================================================

export function useBulkApproveIntents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentIds,
      influencerId,
    }: {
      intentIds: string[];
      influencerId: string;
    }) => {
      const { error } = await supabase
        .from("interaction_intents")
        .update({
          status: 'approved',
          approved_at: new Date().toISOString(),
        })
        .in("id", intentIds);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      queryClient.invalidateQueries({ queryKey: ["intent-stats", influencerId] });
      toast.success("Intenções aprovadas em lote");
    },
    onError: (error) => {
      toast.error("Erro ao aprovar intenções");
      console.error(error);
    },
  });
}

export function useBulkCancelIntents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      intentIds,
      influencerId,
    }: {
      intentIds: string[];
      influencerId: string;
    }) => {
      const { error } = await supabase
        .from("interaction_intents")
        .update({ status: 'cancelled' })
        .in("id", intentIds);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-intents", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["pending-intents"] });
      queryClient.invalidateQueries({ queryKey: ["intent-stats", influencerId] });
      toast.success("Intenções canceladas em lote");
    },
    onError: (error) => {
      toast.error("Erro ao cancelar intenções");
      console.error(error);
    },
  });
}
