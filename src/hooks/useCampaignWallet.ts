import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { toast } from "sonner";

export interface CampaignCostEstimate {
  influencerId: string;
  influencerName: string;
  baseCostCents: number;
  contentCount: number;
}

export interface CampaignFinancialSummary {
  totalCostCents: number;
  reservedCents: number;
  chargedCents: number;
  estimates: CampaignCostEstimate[];
}

// Format cents to BRL currency
export function formatCentsToBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(cents / 100);
}

// Calculate campaign cost based on influencers and content
export function calculateCampaignCost(
  influencers: Array<{ id: string; name: string; followers: number; tier: string }>,
  postsPerInfluencer: number,
  reelsPerInfluencer: number,
  storiesPerInfluencer: number
): CampaignFinancialSummary {
  const estimates: CampaignCostEstimate[] = influencers.map(inf => {
    // Base pricing per tier (in cents)
    let basePerPost = 0;
    let basePerReel = 0;
    let basePerStory = 0;

    switch (inf.tier) {
      case 'nano':
        basePerPost = 5000; // R$ 50
        basePerReel = 10000; // R$ 100
        basePerStory = 2000; // R$ 20
        break;
      case 'micro':
        basePerPost = 15000; // R$ 150
        basePerReel = 30000; // R$ 300
        basePerStory = 5000; // R$ 50
        break;
      case 'medium':
        basePerPost = 35000; // R$ 350
        basePerReel = 70000; // R$ 700
        basePerStory = 12000; // R$ 120
        break;
      case 'macro':
        basePerPost = 80000; // R$ 800
        basePerReel = 150000; // R$ 1500
        basePerStory = 25000; // R$ 250
        break;
      case 'mega':
        basePerPost = 200000; // R$ 2000
        basePerReel = 400000; // R$ 4000
        basePerStory = 60000; // R$ 600
        break;
      default:
        basePerPost = 15000;
        basePerReel = 30000;
        basePerStory = 5000;
    }

    const contentCount = postsPerInfluencer + reelsPerInfluencer + storiesPerInfluencer;
    const baseCostCents = 
      (postsPerInfluencer * basePerPost) + 
      (reelsPerInfluencer * basePerReel) + 
      (storiesPerInfluencer * basePerStory);

    return {
      influencerId: inf.id,
      influencerName: inf.name,
      baseCostCents,
      contentCount,
    };
  });

  const totalCostCents = estimates.reduce((sum, e) => sum + e.baseCostCents, 0);

  return {
    totalCostCents,
    reservedCents: 0,
    chargedCents: 0,
    estimates,
  };
}

// Hook to reserve campaign funds (step before influencer approval)
export function useReserveCampaignFunds() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({
      campaignId,
      amountCents,
    }: {
      campaignId: string;
      amountCents: number;
    }) => {
      if (!user?.id) throw new Error("Usuário não autenticado");

      // Get wallet
      const { data: wallet, error: walletError } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (walletError) throw walletError;
      
      if (!wallet) {
        // Create wallet if doesn't exist
        const { data: newWallet, error: createError } = await supabase
          .from("user_wallets")
          .insert({ user_id: user.id, balance_cents: 0 })
          .select()
          .single();
        if (createError) throw createError;
        throw new Error("Saldo insuficiente na carteira");
      }

      if (wallet.balance_cents < amountCents) {
        throw new Error("Saldo insuficiente na carteira");
      }

      const newBalance = wallet.balance_cents - amountCents;

      // Debit wallet (reserve funds)
      const { error: updateError } = await supabase
        .from("user_wallets")
        .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record reservation transaction
      await supabase.from("wallet_transactions").insert({
        user_id: user.id,
        amount_cents: -amountCents,
        balance_after_cents: newBalance,
        transaction_type: "debit",
        description: `Reserva de créditos - Campanha`,
        reference_id: campaignId,
      });

      // Record campaign-specific transaction
      await supabase.from("campaign_wallet_transactions").insert({
        user_id: user.id,
        campaign_id: campaignId,
        amount_cents: -amountCents,
        balance_after_cents: newBalance,
        transaction_type: "reserve",
        description: "Reserva de créditos para campanha",
      });

      // Update campaign reserved amount
      await supabase
        .from("campaigns")
        .update({ reserved_cost_cents: amountCents })
        .eq("id", campaignId);

      return { newBalance, reservedAmount: amountCents };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-wallet"] });
      queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] });
      toast.success("Créditos reservados para a campanha!");
    },
    onError: (error: Error) => {
      console.error("Error reserving funds:", error);
      toast.error(error.message || "Erro ao reservar créditos");
    },
  });
}

// Hook to charge campaign funds (after dual approval)
export function useChargeCampaignFunds() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({
      campaignId,
      amountCents,
    }: {
      campaignId: string;
      amountCents: number;
    }) => {
      if (!user?.id) throw new Error("Usuário não autenticado");

      // Get current wallet balance
      const { data: wallet, error: walletError } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (walletError) throw walletError;

      // Record final charge transaction
      await supabase.from("campaign_wallet_transactions").insert({
        user_id: user.id,
        campaign_id: campaignId,
        amount_cents: 0, // Already debited during reservation
        balance_after_cents: wallet.balance_cents,
        transaction_type: "charge",
        description: "Confirmação de cobrança - Campanha ativa",
      });

      // Update campaign charged amount (move from reserved to charged)
      const { data: campaign } = await supabase
        .from("campaigns")
        .select("reserved_cost_cents, charged_cost_cents")
        .eq("id", campaignId)
        .single();

      if (campaign) {
        await supabase
          .from("campaigns")
          .update({
            charged_cost_cents: (campaign.charged_cost_cents || 0) + amountCents,
            reserved_cost_cents: 0,
          })
          .eq("id", campaignId);
      }

      return { charged: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-wallet"] });
      queryClient.invalidateQueries({ queryKey: ["campaign"] });
    },
  });
}

// Hook to refund campaign funds (if influencer rejects)
export function useRefundCampaignFunds() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({
      campaignId,
      amountCents,
    }: {
      campaignId: string;
      amountCents: number;
    }) => {
      if (!user?.id) throw new Error("Usuário não autenticado");

      // Get wallet
      const { data: wallet, error: walletError } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (walletError) throw walletError;

      const newBalance = wallet.balance_cents + amountCents;

      // Refund wallet
      const { error: updateError } = await supabase
        .from("user_wallets")
        .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record refund transaction
      await supabase.from("wallet_transactions").insert({
        user_id: user.id,
        amount_cents: amountCents,
        balance_after_cents: newBalance,
        transaction_type: "refund",
        description: `Estorno de campanha - Rejeitada pelo influenciador`,
        reference_id: campaignId,
      });

      // Record campaign-specific transaction
      await supabase.from("campaign_wallet_transactions").insert({
        user_id: user.id,
        campaign_id: campaignId,
        amount_cents: amountCents,
        balance_after_cents: newBalance,
        transaction_type: "refund",
        description: "Estorno - Campanha rejeitada",
      });

      // Clear reserved amount
      await supabase
        .from("campaigns")
        .update({ reserved_cost_cents: 0 })
        .eq("id", campaignId);

      return { newBalance };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-wallet"] });
      queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] });
      toast.success("Créditos estornados para sua carteira!");
    },
  });
}

// Hook to add credits to wallet (simulate payment)
export function useAddWalletCredits() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({ amountCents }: { amountCents: number }) => {
      if (!user?.id) throw new Error("Usuário não autenticado");

      // Get or create wallet
      let { data: wallet, error: walletError } = await supabase
        .from("user_wallets")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (walletError) throw walletError;

      if (!wallet) {
        const { data: newWallet, error: createError } = await supabase
          .from("user_wallets")
          .insert({ user_id: user.id, balance_cents: 0 })
          .select()
          .single();
        if (createError) throw createError;
        wallet = newWallet;
      }

      const newBalance = wallet.balance_cents + amountCents;

      // Credit wallet
      const { error: updateError } = await supabase
        .from("user_wallets")
        .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      await supabase.from("wallet_transactions").insert({
        user_id: user.id,
        amount_cents: amountCents,
        balance_after_cents: newBalance,
        transaction_type: "credit",
        description: "Adição de créditos",
      });

      return { newBalance };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-wallet"] });
      queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] });
      toast.success("Créditos adicionados com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao adicionar créditos");
    },
  });
}
