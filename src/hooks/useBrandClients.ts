import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";
 

export interface BrandPlan {
  id: string;
  code: string;
  name: string;
  tier: 'starter' | 'growth' | 'pro' | null;
  content_type: 'image' | 'video' | 'full' | null;
  monthly_price_brl: number;
  included_static_posts: number;
  monthly_stories: number;
  included_videos: number;
  included_internal_campaign_assets: number;
  campaign_revenue_share_percent: number;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

export interface BrandClient {
  id: string;
  name: string;
  legal_name: string | null;
  contact_name: string | null;
  contact_email: string;
  whatsapp: string | null;
  notes: string | null;
  status: 'active' | 'past_due' | 'suspended';
  user_id: string | null;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface BrandSubscription {
  id: string;
  brand_client_id: string;
  plan_id: string;
  cycle_start: string;
  cycle_end: string;
  renew_day_of_month: number;
  extra_internal_assets: number;
  status: 'active' | 'grace' | 'suspended';
  grace_days: number;
  days_remaining_cached: number | null;
  mercadopago_preapproval_id: string | null;
  mercadopago_checkout_url: string | null;
  last_payment_at: string | null;
  // Price override fields
  agreed_monthly_price: number | null;
  revenue_share_percent: number | null;
  commercial_notes: string | null;
  is_legacy: boolean;
  created_at: string;
  updated_at: string;
  brand_plans?: BrandPlan;
}

export interface BrandClientInfluencer {
  id: string;
  name: string;
  handle: string;
  profile_photo_url: string | null;
}

export interface BrandClientWithDetails extends BrandClient {
  subscription?: BrandSubscription | null;
  influencer?: BrandClientInfluencer | null; // First influencer (legacy)
  influencers?: BrandClientInfluencer[]; // All influencers linked to this client
}

// Fetch all brand plans (active only, ordered by tier and type)
export const useBrandPlans = () => {
  return useQuery({
    queryKey: ["brand-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_plans")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) throw error;
      
      // Map to interface with defaults for new columns
      return (data || []).map((plan: any) => ({
        id: plan.id,
        code: plan.code,
        name: plan.name,
        tier: plan.tier || null,
        content_type: plan.content_type || null,
        monthly_price_brl: plan.monthly_price_brl,
        included_static_posts: plan.included_static_posts,
        monthly_stories: plan.monthly_stories ?? 0,
        included_videos: plan.included_videos,
        included_internal_campaign_assets: plan.included_internal_campaign_assets,
        campaign_revenue_share_percent: plan.campaign_revenue_share_percent ?? 40,
        description: plan.description,
        is_active: plan.is_active,
        display_order: plan.display_order ?? 100,
      })) as BrandPlan[];
    },
  });
};

// Fetch all brand clients with details
export const useBrandClients = () => {
  return useQuery({
    queryKey: ["brand-clients"],
    queryFn: async () => {
      // Get brand clients
      const { data: clients, error: clientsError } = await supabase
        .from("brand_clients")
        .select("*")
        .order("created_at", { ascending: false });

      if (clientsError) throw clientsError;

      // Get subscriptions for all clients
      const clientIds = clients.map(c => c.id);
      const { data: subscriptions } = await supabase
        .from("brand_subscriptions")
        .select("*, brand_plans(*)")
        .in("brand_client_id", clientIds);

      // Get ALL influencers linked to clients via N:N junction table
      const { data: links } = await supabase
        .from("influencer_clients")
        .select("client_id, influencers(id, name, handle, profile_photo_url)")
        .in("client_id", clientIds);

      // Merge data - group influencers by client
      return clients.map(client => {
        const clientLinks = links?.filter(l => l.client_id === client.id) || [];
        const clientInfluencers = clientLinks
          .map(l => l.influencers as BrandClientInfluencer | null)
          .filter(Boolean) as BrandClientInfluencer[];
        return {
          ...client,
          subscription: subscriptions?.find(s => s.brand_client_id === client.id) || null,
          influencer: clientInfluencers[0] || null, // First influencer (legacy compatibility)
          influencers: clientInfluencers, // All influencers via N:N
        };
      }) as BrandClientWithDetails[];
    },
  });
};

// Fetch single brand client
export const useBrandClient = (id: string | undefined) => {
  return useQuery({
    queryKey: ["brand-client", id],
    queryFn: async () => {
      if (!id) return null;

      const { data: client, error } = await supabase
        .from("brand_clients")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;

      // Get subscription
      const { data: subscription } = await supabase
        .from("brand_subscriptions")
        .select("*, brand_plans(*)")
        .eq("brand_client_id", id)
        .maybeSingle();

      // Get ALL influencers for this client via N:N junction table
      const { data: influencerLinks } = await supabase
        .from("influencer_clients")
        .select("influencers(id, name, handle, profile_photo_url)")
        .eq("client_id", id);

      const influencers = (influencerLinks || [])
        .map(l => l.influencers as BrandClientInfluencer | null)
        .filter(Boolean) as BrandClientInfluencer[];

      // Get credits for current cycle
      const now = new Date();
      const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      const { data: credits } = await supabase
        .from("brand_credits_ledger")
        .select("*")
        .eq("brand_client_id", id)
        .eq("cycle_key", cycleKey);

      const creditBalance = {
        static_post: 0,
        story: 0,
        video: 0,
        internal_asset: 0,
      };

      credits?.forEach(c => {
        if (c.credit_type in creditBalance) {
          creditBalance[c.credit_type as keyof typeof creditBalance] += c.delta;
        }
      });

      return {
        ...client,
        subscription,
        influencer: influencers?.[0] || null, // First (legacy)
        influencers: influencers || [], // All
        creditBalance,
      };
    },
    enabled: !!id,
  });
};

// Create brand client with price override support
export const useCreateBrandClient = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      legal_name?: string;
      contact_name?: string;
      contact_email: string;
      whatsapp?: string;
      notes?: string;
      plan_id: string;
      renew_day_of_month?: number;
      extra_internal_assets?: number;
      // Price override fields
      agreed_monthly_price?: number | null;
      commercial_notes?: string;
      logo_url?: string | null;
    }) => {
      // 1) Get plan details for revenue share
      const { data: plan } = await supabase
        .from("brand_plans")
        .select("campaign_revenue_share_percent, included_static_posts, included_videos, included_internal_campaign_assets")
        .eq("id", input.plan_id)
        .single();

      // 2) Create brand client
      const { data: client, error: clientError } = await supabase
        .from("brand_clients")
        .insert({
          name: input.name,
          legal_name: input.legal_name,
          contact_name: input.contact_name,
          contact_email: input.contact_email.trim().toLowerCase(),
          whatsapp: input.whatsapp,
          notes: input.notes,
          logo_url: input.logo_url,
        })
        .select()
        .single();

      if (clientError) throw clientError;

      // 3) Create subscription with price override
      const cycleStart = new Date();
      const cycleEnd = new Date();
      cycleEnd.setDate(cycleEnd.getDate() + 30);

      const { data: subscription, error: subError } = await supabase
        .from("brand_subscriptions")
        .insert({
          brand_client_id: client.id,
          plan_id: input.plan_id,
          cycle_start: cycleStart.toISOString().split('T')[0],
          cycle_end: cycleEnd.toISOString().split('T')[0],
          renew_day_of_month: input.renew_day_of_month || 1,
          extra_internal_assets: input.extra_internal_assets || 0,
          agreed_monthly_price: input.agreed_monthly_price || null,
          revenue_share_percent: (plan as any)?.campaign_revenue_share_percent ?? 40,
          commercial_notes: input.commercial_notes || null,
          is_legacy: false,
        })
        .select("id")
        .single();

      if (subError) throw subError;

      // 3b) Provision initial credits in ledger
      if (subscription && plan) {
        const cycleKey = `${cycleStart.getFullYear()}-${String(cycleStart.getMonth() + 1).padStart(2, '0')}`;
        const creditsToGrant = [
          { brand_client_id: client.id, subscription_id: subscription.id, cycle_key: cycleKey, credit_type: 'static_post' as const, delta: (plan as any).included_static_posts || 0, reason: 'cycle_grant' },
          { brand_client_id: client.id, subscription_id: subscription.id, cycle_key: cycleKey, credit_type: 'video' as const, delta: (plan as any).included_videos || 0, reason: 'cycle_grant' },
          { brand_client_id: client.id, subscription_id: subscription.id, cycle_key: cycleKey, credit_type: 'internal_asset' as const, delta: ((plan as any).included_internal_campaign_assets || 0) + (input.extra_internal_assets || 0), reason: 'cycle_grant' },
        ].filter(c => c.delta > 0);

        if (creditsToGrant.length > 0) {
          await supabase.from("brand_credits_ledger").insert(creditsToGrant);
        }
      }

      // 4) Auto-seed default feature flags (all disabled) — idempotent
      const defaultFlags = [
        'feature_agency_module',
        'feature_creative_bank',
        'feature_brand_guide',
        'feature_contracts',
        'feature_briefs',
      ];

      for (const flagKey of defaultFlags) {
        await supabase
          .from("brand_feature_flags")
          .upsert(
            { brand_client_id: client.id, flag_key: flagKey, enabled: false },
            { onConflict: "brand_client_id,flag_key", ignoreDuplicates: true }
          );
      }

      return client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      toast.success("Cliente marca criado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao criar cliente: ${error.message}`);
    },
  });
};

// Update brand client
export const useUpdateBrandClient = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<BrandClient> & { id: string }) => {
      const { data, error } = await supabase
        .from("brand_clients")
        .update(updates)
        .eq("id", id)
        .select();

      if (error) throw error;
      // Return the updated record (first in array) or use id as fallback
      return data?.[0] || { id };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      queryClient.invalidateQueries({ queryKey: ["brand-client", data.id] });
      toast.success("Cliente atualizado!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao atualizar: ${error.message}`);
    },
  });
};

// Create user access for brand client
export const useCreateBrandClientUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      email: string;
      password: string;
      name?: string;
    }) => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) {
        throw new Error("Sessão admin não encontrada");
      }

      const { data, error } = await supabase.functions.invoke('create-brand-client-user', {
        body: { ...input, sessionToken }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      queryClient.invalidateQueries({ queryKey: ["brand-client", variables.brand_client_id] });
      toast.success("Acesso criado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao criar acesso: ${error.message}`);
    },
  });
};

// Grant credits for subscription
export const useGrantBrandCredits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (subscription_id: string) => {
      const { data, error } = await supabase.functions.invoke('grant-brand-credits', {
        body: { subscription_id, sessionToken: getAdminSessionToken() }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      queryClient.invalidateQueries({ queryKey: ["brand-client"] });
      queryClient.invalidateQueries({ queryKey: ["influencer-content-balances"] });
      toast.success("Créditos concedidos!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao conceder créditos: ${error.message}`);
    },
  });
};

// Add extra credits
export const useAddBrandCredits = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      subscription_id: string;
      credit_type: 'static_post' | 'video' | 'internal_asset';
      amount: number;
      reason?: string;
    }) => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) {
        throw new Error("Sessão admin não encontrada");
      }

      const { data, error } = await supabase.functions.invoke('admin-add-brand-credits', {
        body: {
          sessionToken,
          brand_client_id: input.brand_client_id,
          subscription_id: input.subscription_id,
          credit_type: input.credit_type,
          amount: input.amount,
          reason: input.reason,
        }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      toast.success("Créditos adicionados!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao adicionar créditos: ${error.message}`);
    },
  });
};

// Realtime subscription for brand credits ledger changes
export const useBrandCreditsRealtime = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('brand-credits-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'brand_credits_ledger',
        },
        () => {
          // Invalidate all credit-related queries
          queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
          queryClient.invalidateQueries({ queryKey: ["brand-client"] });
          queryClient.invalidateQueries({ queryKey: ["influencer-content-balances"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
};

// Calculate days remaining
export const calculateDaysRemaining = (cycleEnd: string): number => {
  const end = new Date(cycleEnd);
  const now = new Date();
  const diff = end.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
};
