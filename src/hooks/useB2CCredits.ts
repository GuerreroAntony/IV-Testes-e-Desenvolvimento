import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CampaignCostEstimate, formatCredits, generateCostDescription } from "@/lib/b2cCredits";

interface CreditsBalance {
  balance: number;
  used: number;
}

export function useCreditsBalance() {
  return useQuery({
    queryKey: ["b2c-credits-balance"],
    queryFn: async (): Promise<CreditsBalance> => {
      const { data, error } = await supabase
        .from("settings")
        .select("b2c_credits_balance, b2c_credits_used")
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      return {
        balance: data?.b2c_credits_balance ?? 100,
        used: data?.b2c_credits_used ?? 0,
      };
    },
  });
}

export function useChargeCredits() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      amount,
      campaignId,
      campaignName,
      estimate,
      description,
    }: {
      amount: number;
      campaignId?: string;
      campaignName?: string;
      estimate?: CampaignCostEstimate;
      description?: string;
    }) => {
      // Get current balance
      const { data: settings, error: fetchError } = await supabase
        .from("settings")
        .select("id, b2c_credits_balance, b2c_credits_used")
        .limit(1)
        .maybeSingle();

      if (fetchError) throw fetchError;

      const currentBalance = settings?.b2c_credits_balance ?? 100;
      const currentUsed = settings?.b2c_credits_used ?? 0;

      if (currentBalance < amount) {
        throw new Error(`Créditos insuficientes. Saldo: ${formatCredits(currentBalance)}, Custo: ${formatCredits(amount)}`);
      }

      const newBalance = currentBalance - amount;
      const newUsed = currentUsed + amount;

      // Update balance
      const { error: updateError } = await supabase
        .from("settings")
        .update({
          b2c_credits_balance: newBalance,
          b2c_credits_used: newUsed,
        })
        .eq("id", settings?.id);

      if (updateError) throw updateError;

      // Log transaction
      await supabase.from("b2c_credit_transactions").insert({
        campaign_id: campaignId || null,
        transaction_type: "charge",
        amount: -amount,
        balance_after: newBalance,
        description: description || (campaignName ? generateCostDescription(estimate!, campaignName) : "Cobrança de créditos"),
        cost_breakdown: estimate ? {
          influencers: estimate.influencerBreakdowns.length,
          content_subtotal: estimate.contentSubtotal,
          actions_subtotal: estimate.actionsSubtotal,
          total: estimate.totalCost,
        } : {},
      });

      return { newBalance, charged: amount };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["b2c-credits-balance"] });
      queryClient.invalidateQueries({ queryKey: ["b2c-credit-transactions"] });
      toast.success(`${formatCredits(data.charged)} cobrados. Novo saldo: ${formatCredits(data.newBalance)}`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useAddCredits() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      amount,
      reason,
    }: {
      amount: number;
      reason: string;
    }) => {
      const { data: settings, error: fetchError } = await supabase
        .from("settings")
        .select("id, b2c_credits_balance")
        .limit(1)
        .maybeSingle();

      if (fetchError) throw fetchError;

      const currentBalance = settings?.b2c_credits_balance ?? 0;
      const newBalance = currentBalance + amount;

      const { error: updateError } = await supabase
        .from("settings")
        .update({ b2c_credits_balance: newBalance })
        .eq("id", settings?.id);

      if (updateError) throw updateError;

      await supabase.from("b2c_credit_transactions").insert({
        transaction_type: "bonus",
        amount: amount,
        balance_after: newBalance,
        description: reason,
      });

      return { newBalance, added: amount };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["b2c-credits-balance"] });
      queryClient.invalidateQueries({ queryKey: ["b2c-credit-transactions"] });
      toast.success(`${formatCredits(data.added)} adicionados ao saldo`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

export function useCreditTransactions(limit: number = 20) {
  return useQuery({
    queryKey: ["b2c-credit-transactions", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("b2c_credit_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data;
    },
  });
}
