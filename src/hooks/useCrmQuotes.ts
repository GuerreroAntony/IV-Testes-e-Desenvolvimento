import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type CrmQuoteStatus = 'draft' | 'sent' | 'approved' | 'rejected';

export interface CrmQuote {
  id: string;
  lead_id: string;
  created_at: string;
  updated_at: string;
  version: number;
  status: CrmQuoteStatus;
  title: string;
  plan_tier: string | null;
  plan_type: string | null;
  monthly_price_brl: number;
  override_price_brl: number | null;
  setup_fee_brl: number | null;
  included_deliverables: Record<string, any>;
  revenue_share_enabled: boolean;
  revenue_share_percent: number | null;
  commercial_notes: string | null;
  validity_days: number;
  ai_quote_image_url: string | null;
  ai_quote_image_prompt: string | null;
}

export interface CrmQuoteInfluencer {
  id: string;
  quote_id: string;
  influencer_id: string | null;
  influencer_name: string;
  niche: string | null;
  followers_simulated: number | null;
  notes: string | null;
}

export const QUOTE_STATUS_LABELS: Record<CrmQuoteStatus, string> = {
  draft: 'Rascunho',
  sent: 'Enviado',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

export const QUOTE_STATUS_COLORS: Record<CrmQuoteStatus, string> = {
  draft: 'bg-gray-100 text-gray-800',
  sent: 'bg-blue-100 text-blue-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};

export const useCrmQuotes = (leadId: string | undefined) => {
  return useQuery({
    queryKey: ["crm-quotes", leadId],
    queryFn: async () => {
      if (!leadId) return [];
      const { data, error } = await supabase
        .from("crm_quotes")
        .select("*")
        .eq("lead_id", leadId)
        .order("version", { ascending: false });
      if (error) throw error;
      return (data || []) as CrmQuote[];
    },
    enabled: !!leadId,
  });
};

export const useCrmQuoteInfluencers = (quoteId: string | undefined) => {
  return useQuery({
    queryKey: ["crm-quote-influencers", quoteId],
    queryFn: async () => {
      if (!quoteId) return [];
      const { data, error } = await supabase
        .from("crm_quote_influencers")
        .select("*")
        .eq("quote_id", quoteId);
      if (error) throw error;
      return (data || []) as CrmQuoteInfluencer[];
    },
    enabled: !!quoteId,
  });
};

export const useCreateCrmQuote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      lead_id: string;
      title: string;
      plan_tier?: string;
      plan_type?: string;
      monthly_price_brl: number;
      override_price_brl?: number | null;
      setup_fee_brl?: number | null;
      included_deliverables?: Record<string, any>;
      revenue_share_enabled?: boolean;
      revenue_share_percent?: number | null;
      commercial_notes?: string;
      validity_days?: number;
      influencers?: Array<{ influencer_id?: string | null; influencer_name: string; niche?: string; followers_simulated?: number; notes?: string }>;
    }) => {
      // Get next version
      const { data: existing } = await supabase
        .from("crm_quotes")
        .select("version")
        .eq("lead_id", input.lead_id)
        .order("version", { ascending: false })
        .limit(1);
      
      const nextVersion = (existing?.[0]?.version || 0) + 1;
      const { influencers, ...quoteData } = input;

      const { data: quote, error } = await supabase
        .from("crm_quotes")
        .insert({ ...quoteData, version: nextVersion } as any)
        .select()
        .single();
      if (error) throw error;

      // Insert influencers
      if (influencers && influencers.length > 0) {
        const rows = influencers.map(inf => ({
          quote_id: quote.id,
          influencer_id: inf.influencer_id || null,
          influencer_name: inf.influencer_name,
          niche: inf.niche || null,
          followers_simulated: inf.followers_simulated || null,
          notes: inf.notes || null,
        }));
        await supabase.from("crm_quote_influencers").insert(rows as any);
      }

      return quote as CrmQuote;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["crm-quotes", data.lead_id] });
      toast.success("Orçamento criado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useUpdateCrmQuote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, lead_id, ...updates }: Partial<CrmQuote> & { id: string; lead_id: string }) => {
      const { data, error } = await supabase
        .from("crm_quotes")
        .update(updates as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return { ...(data as CrmQuote), lead_id };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["crm-quotes", data.lead_id] });
      toast.success("Orçamento atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDeleteCrmQuote = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, lead_id }: { id: string; lead_id: string }) => {
      // Delete influencers first
      await supabase.from("crm_quote_influencers").delete().eq("quote_id", id);
      const { error } = await supabase.from("crm_quotes").delete().eq("id", id);
      if (error) throw error;
      return { lead_id };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["crm-quotes", data.lead_id] });
      toast.success("Orçamento excluído!");
    },
    onError: (e: Error) => toast.error(`Erro ao excluir: ${e.message}`),
  });
};
