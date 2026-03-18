import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { toast } from "sonner";

export interface UserWallet {
  id: string;
  user_id: string;
  balance_cents: number;
  created_at: string;
  updated_at: string;
}

export interface WalletTransaction {
  id: string;
  user_id: string;
  influencer_id: string | null;
  amount_cents: number;
  balance_after_cents: number;
  transaction_type: 'credit' | 'debit' | 'subscription' | 'refund';
  description: string;
  reference_id: string | null;
  created_at: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price_cents: number;
  posts_per_week: number;
  description: string | null;
  is_active: boolean;
}

// Format cents to BRL currency
export function formatCentsToBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(cents / 100);
}

// Hook to get user's wallet
export function useUserWallet() {
  const { user } = useCreatorAuth();

  return useQuery({
    queryKey: ['user-wallet', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      // Try to get existing wallet
      const { data: wallet, error } = await supabase
        .from('user_wallets')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      // If no wallet exists, create one
      if (!wallet) {
        const { data: newWallet, error: createError } = await supabase
          .from('user_wallets')
          .insert({ user_id: user.id, balance_cents: 0 })
          .select()
          .single();

        if (createError) throw createError;
        return newWallet as UserWallet;
      }

      return wallet as UserWallet;
    },
    enabled: !!user?.id,
  });
}

// Hook to get wallet transactions
export function useWalletTransactions(limit = 20) {
  const { user } = useCreatorAuth();

  return useQuery({
    queryKey: ['wallet-transactions', user?.id, limit],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as WalletTransaction[];
    },
    enabled: !!user?.id,
  });
}

// Hook to get subscription plans
export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ['subscription-plans'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('price_cents', { ascending: true });

      if (error) throw error;
      return data as SubscriptionPlan[];
    },
  });
}

// Hook to check if influencer subscription is active
export function useInfluencerSubscriptionStatus(influencerId: string | undefined) {
  return useQuery({
    queryKey: ['influencer-subscription-status', influencerId],
    queryFn: async () => {
      if (!influencerId) return null;

      const { data, error } = await supabase
        .from('influencers')
        .select('subscription_plan, subscription_status, subscription_valid_until, billing_method, next_billing_date')
        .eq('id', influencerId)
        .single();

      if (error) throw error;

      const isActive = data.subscription_status === 'active' && 
        data.subscription_valid_until && 
        new Date(data.subscription_valid_until) > new Date();

      return {
        ...data,
        isActive,
      };
    },
    enabled: !!influencerId,
  });
}

// Admin hook to add credits to a user's wallet
export function useAdminAddWalletCredits() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      userId, 
      amountCents, 
      description 
    }: { 
      userId: string; 
      amountCents: number; 
      description: string;
    }) => {
      // Get or create wallet
      let { data: wallet, error: walletError } = await supabase
        .from('user_wallets')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (walletError) throw walletError;

      if (!wallet) {
        const { data: newWallet, error: createError } = await supabase
          .from('user_wallets')
          .insert({ user_id: userId, balance_cents: 0 })
          .select()
          .single();
        if (createError) throw createError;
        wallet = newWallet;
      }

      const newBalance = wallet.balance_cents + amountCents;

      // Update wallet balance
      const { error: updateError } = await supabase
        .from('user_wallets')
        .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
        .eq('id', wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      const { error: txError } = await supabase
        .from('wallet_transactions')
        .insert({
          user_id: userId,
          amount_cents: amountCents,
          balance_after_cents: newBalance,
          transaction_type: 'credit',
          description,
        });

      if (txError) throw txError;

      return { newBalance };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
      toast.success('Créditos adicionados com sucesso!');
    },
    onError: (error) => {
      console.error('Error adding credits:', error);
      toast.error('Erro ao adicionar créditos');
    },
  });
}

// Hook to pay influencer subscription from wallet
export function usePayInfluencerSubscription() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({ 
      influencerId, 
      planId 
    }: { 
      influencerId: string; 
      planId: string;
    }) => {
      if (!user?.id) throw new Error('User not authenticated');

      // Get plan details
      const { data: plan, error: planError } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('id', planId)
        .single();

      if (planError || !plan) throw new Error('Plano não encontrado');

      // Get wallet
      const { data: wallet, error: walletError } = await supabase
        .from('user_wallets')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (walletError) throw walletError;
      if (!wallet || wallet.balance_cents < plan.price_cents) {
        throw new Error('Saldo insuficiente na carteira');
      }

      const newBalance = wallet.balance_cents - plan.price_cents;

      // Debit wallet
      const { error: updateError } = await supabase
        .from('user_wallets')
        .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
        .eq('id', wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      const { error: txError } = await supabase
        .from('wallet_transactions')
        .insert({
          user_id: user.id,
          influencer_id: influencerId,
          amount_cents: -plan.price_cents,
          balance_after_cents: newBalance,
          transaction_type: 'subscription',
          description: `Mensalidade ${plan.name} - Influenciador`,
        });

      if (txError) throw txError;

      // Calculate next billing date (30 days from now)
      const now = new Date();
      const nextBilling = new Date(now);
      nextBilling.setDate(nextBilling.getDate() + 30);
      const validUntil = new Date(nextBilling);

      // Update influencer subscription status
      const { error: influencerError } = await supabase
        .from('influencers')
        .update({
          subscription_plan: planId,
          subscription_status: 'active',
          subscription_valid_until: validUntil.toISOString(),
          billing_method: 'wallet',
          last_billing_date: now.toISOString(),
          next_billing_date: nextBilling.toISOString(),
        })
        .eq('id', influencerId);

      if (influencerError) throw influencerError;

      return { newBalance, validUntil };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
      queryClient.invalidateQueries({ queryKey: ['influencer-subscription-status'] });
      queryClient.invalidateQueries({ queryKey: ['user-influencers'] });
      toast.success('Assinatura paga com sucesso!');
    },
    onError: (error: Error) => {
      console.error('Error paying subscription:', error);
      toast.error(error.message || 'Erro ao processar pagamento');
    },
  });
}
