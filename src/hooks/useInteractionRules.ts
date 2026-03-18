import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { InteractionRule, InteractionConditions, ActionConfig, InteractionTriggerType, SuggestedAction } from "@/types/influencerBrain";
import { toast } from "sonner";

export function useInteractionRules(influencerId: string) {
  return useQuery({
    queryKey: ["interaction-rules", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("interaction_rules")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("priority", { ascending: false });

      if (error) throw error;
      return data as InteractionRule[];
    },
    enabled: !!influencerId,
  });
}

export function useCreateInteractionRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      triggerType,
      suggestedAction,
      conditions = {},
      actionConfig = {},
      priority = 0,
      description,
    }: {
      influencerId: string;
      triggerType: InteractionTriggerType;
      suggestedAction: SuggestedAction;
      conditions?: InteractionConditions;
      actionConfig?: ActionConfig;
      priority?: number;
      description?: string;
    }) => {
      const { data, error } = await supabase
        .from("interaction_rules")
        .insert({
          influencer_id: influencerId,
          trigger_type: triggerType,
          suggested_action: suggestedAction,
          conditions,
          action_config: actionConfig,
          priority,
          description,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-rules", influencerId] });
      toast.success("Regra de interação criada");
    },
    onError: (error) => {
      toast.error("Erro ao criar regra de interação");
      console.error(error);
    },
  });
}

export function useUpdateInteractionRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ruleId,
      influencerId,
      data,
    }: {
      ruleId: string;
      influencerId: string;
      data: Partial<InteractionRule>;
    }) => {
      const { error } = await supabase
        .from("interaction_rules")
        .update(data)
        .eq("id", ruleId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-rules", influencerId] });
      toast.success("Regra de interação atualizada");
    },
    onError: (error) => {
      toast.error("Erro ao atualizar regra de interação");
      console.error(error);
    },
  });
}

export function useDeleteInteractionRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ruleId,
      influencerId,
    }: {
      ruleId: string;
      influencerId: string;
    }) => {
      const { error } = await supabase
        .from("interaction_rules")
        .delete()
        .eq("id", ruleId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["interaction-rules", influencerId] });
      toast.success("Regra de interação removida");
    },
    onError: (error) => {
      toast.error("Erro ao remover regra de interação");
      console.error(error);
    },
  });
}
