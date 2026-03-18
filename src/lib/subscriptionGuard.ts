import { supabase } from "@/integrations/supabase/client";

export interface SubscriptionCheckResult {
  canGenerate: boolean;
  reason?: string;
  influencerId: string;
  subscriptionStatus: string | null;
  validUntil: string | null;
}

/**
 * Check if an influencer has an active subscription and can generate content.
 * This is used as a guard before any content generation.
 */
export async function checkInfluencerSubscription(
  influencerId: string
): Promise<SubscriptionCheckResult> {
  const { data: influencer, error } = await supabase
    .from('influencers')
    .select('id, subscription_status, subscription_valid_until, subscription_plan, owner_type, created_by')
    .eq('id', influencerId)
    .single();

  if (error || !influencer) {
    return {
      canGenerate: false,
      reason: 'Influenciador não encontrado',
      influencerId,
      subscriptionStatus: null,
      validUntil: null,
    };
  }

  // System-owned influencers (platform) don't need subscriptions
  if (influencer.owner_type === 'platform' || !influencer.created_by) {
    return {
      canGenerate: true,
      influencerId,
      subscriptionStatus: 'active',
      validUntil: null,
    };
  }

  // User-owned influencers need active subscription
  const now = new Date();
  const validUntil = influencer.subscription_valid_until 
    ? new Date(influencer.subscription_valid_until) 
    : null;

  const isActive = 
    influencer.subscription_status === 'active' && 
    validUntil && 
    validUntil > now;

  if (!isActive) {
    // Mark as overdue if status is still active but expired
    if (influencer.subscription_status === 'active' && validUntil && validUntil <= now) {
      await supabase
        .from('influencers')
        .update({ subscription_status: 'overdue' })
        .eq('id', influencerId);
    }

    return {
      canGenerate: false,
      reason: influencer.subscription_status === 'overdue' 
        ? 'Pagamento pendente - assinatura vencida'
        : influencer.subscription_status === 'paused'
        ? 'Assinatura pausada'
        : influencer.subscription_status === 'canceled'
        ? 'Assinatura cancelada'
        : 'Assinatura não ativa',
      influencerId,
      subscriptionStatus: influencer.subscription_status,
      validUntil: influencer.subscription_valid_until,
    };
  }

  return {
    canGenerate: true,
    influencerId,
    subscriptionStatus: influencer.subscription_status,
    validUntil: influencer.subscription_valid_until,
  };
}

/**
 * Check multiple influencers at once and return only those with active subscriptions
 */
export async function filterActiveSubscriptionInfluencers(
  influencerIds: string[]
): Promise<string[]> {
  if (influencerIds.length === 0) return [];

  const { data: influencers, error } = await supabase
    .from('influencers')
    .select('id, subscription_status, subscription_valid_until, owner_type, created_by')
    .in('id', influencerIds);

  if (error || !influencers) return [];

  const now = new Date();

  return influencers
    .filter(inf => {
      // Platform influencers always active
      if (inf.owner_type === 'platform' || !inf.created_by) return true;

      // Check subscription validity
      const validUntil = inf.subscription_valid_until 
        ? new Date(inf.subscription_valid_until) 
        : null;

      return inf.subscription_status === 'active' && validUntil && validUntil > now;
    })
    .map(inf => inf.id);
}

/**
 * Attempt to auto-debit wallet for overdue subscriptions
 */
export async function attemptAutoDebitForInfluencer(
  influencerId: string
): Promise<{ success: boolean; message: string }> {
  const { data: influencer, error: infError } = await supabase
    .from('influencers')
    .select('id, subscription_plan, created_by, billing_method')
    .eq('id', influencerId)
    .single();

  if (infError || !influencer || !influencer.created_by) {
    return { success: false, message: 'Influenciador não encontrado' };
  }

  // Only wallet billing method can auto-debit
  if (influencer.billing_method !== 'wallet') {
    return { success: false, message: 'Método de pagamento não suporta débito automático' };
  }

  // Get plan price
  const { data: plan, error: planError } = await supabase
    .from('subscription_plans')
    .select('price_cents')
    .eq('id', influencer.subscription_plan || 'basic')
    .single();

  if (planError || !plan) {
    return { success: false, message: 'Plano não encontrado' };
  }

  // Get user wallet
  const { data: wallet, error: walletError } = await supabase
    .from('user_wallets')
    .select('id, balance_cents')
    .eq('user_id', influencer.created_by)
    .maybeSingle();

  if (walletError || !wallet) {
    return { success: false, message: 'Carteira não encontrada' };
  }

  if (wallet.balance_cents < plan.price_cents) {
    return { success: false, message: 'Saldo insuficiente' };
  }

  // Debit wallet
  const newBalance = wallet.balance_cents - plan.price_cents;

  const { error: updateError } = await supabase
    .from('user_wallets')
    .update({ balance_cents: newBalance, updated_at: new Date().toISOString() })
    .eq('id', wallet.id);

  if (updateError) {
    return { success: false, message: 'Erro ao debitar carteira' };
  }

  // Record transaction
  await supabase
    .from('wallet_transactions')
    .insert({
      user_id: influencer.created_by,
      influencer_id: influencerId,
      amount_cents: -plan.price_cents,
      balance_after_cents: newBalance,
      transaction_type: 'subscription',
      description: 'Renovação automática de assinatura',
    });

  // Update influencer subscription
  const now = new Date();
  const nextBilling = new Date(now);
  nextBilling.setDate(nextBilling.getDate() + 30);

  await supabase
    .from('influencers')
    .update({
      subscription_status: 'active',
      subscription_valid_until: nextBilling.toISOString(),
      last_billing_date: now.toISOString(),
      next_billing_date: nextBilling.toISOString(),
    })
    .eq('id', influencerId);

  return { success: true, message: 'Assinatura renovada automaticamente' };
}
