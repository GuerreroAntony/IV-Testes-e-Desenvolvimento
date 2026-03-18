import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ContentDecisionRules } from "@/types/influencerBrain";
import { toast } from "sonner";

export function useContentDecisionRules(influencerId: string) {
  return useQuery({
    queryKey: ["content-decision-rules", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_decision_rules")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as ContentDecisionRules | null;
    },
    enabled: !!influencerId,
  });
}

export function useUpdateContentDecisionRules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      data,
    }: {
      influencerId: string;
      data: Partial<ContentDecisionRules>;
    }) => {
      const { error } = await supabase
        .from("content_decision_rules")
        .upsert({
          influencer_id: influencerId,
          ...data,
        }, {
          onConflict: 'influencer_id'
        });

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["content-decision-rules", influencerId] });
      toast.success("Regras de conteúdo atualizadas");
    },
    onError: (error) => {
      toast.error("Erro ao atualizar regras de conteúdo");
      console.error(error);
    },
  });
}
