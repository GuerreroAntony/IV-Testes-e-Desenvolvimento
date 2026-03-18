import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type CrmLeadOrigin = 'waitlist' | 'manual' | 'inbound' | 'referral';
export type CrmLeadStage = 'novo' | 'contato_feito' | 'qualificado' | 'proposta_enviada' | 'negociacao' | 'aprovado' | 'virou_cliente' | 'perdido';
export type CrmLeadInterest = 'influencer_virtual' | 'gemeo_digital' | 'campanha' | 'b2b_marca';

export interface CrmLead {
  id: string;
  created_at: string;
  updated_at: string;
  origin: CrmLeadOrigin;
  full_name: string;
  company_name: string | null;
  email: string | null;
  phone_whatsapp: string | null;
  instagram_handle: string | null;
  interested_in: CrmLeadInterest | null;
  notes: string | null;
  stage: CrmLeadStage;
  stage_reason: string | null;
  assigned_to: string | null;
  last_contact_at: string | null;
  next_followup_at: string | null;
  estimated_value_brl: number | null;
  related_brand_client_id: string | null;
  tags: string[];
}

export const CRM_STAGES: { value: CrmLeadStage; label: string; color: string }[] = [
  { value: 'novo', label: 'Novo Lead', color: 'bg-blue-500' },
  { value: 'contato_feito', label: 'Contato Feito', color: 'bg-cyan-500' },
  { value: 'qualificado', label: 'Qualificado', color: 'bg-indigo-500' },
  { value: 'proposta_enviada', label: 'Proposta Enviada', color: 'bg-purple-500' },
  { value: 'negociacao', label: 'Negociação', color: 'bg-amber-500' },
  { value: 'aprovado', label: 'Aprovado', color: 'bg-green-500' },
  { value: 'virou_cliente', label: 'Virou Cliente', color: 'bg-emerald-600' },
  { value: 'perdido', label: 'Perdido', color: 'bg-red-500' },
];

export const ORIGIN_LABELS: Record<CrmLeadOrigin, string> = {
  waitlist: 'Waitlist',
  manual: 'Manual',
  inbound: 'Inbound',
  referral: 'Indicação',
};

export const INTEREST_LABELS: Record<CrmLeadInterest, string> = {
  influencer_virtual: 'Influenciador Virtual',
  gemeo_digital: 'Gêmeo Digital',
  campanha: 'Campanha',
  b2b_marca: 'B2B Marca',
};

export const useCrmLeads = () => {
  return useQuery({
    queryKey: ["crm-leads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crm_leads")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data || []) as CrmLead[];
    },
  });
};

export const useCrmLead = (id: string | undefined) => {
  return useQuery({
    queryKey: ["crm-lead", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("crm_leads")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data as CrmLead;
    },
    enabled: !!id,
  });
};

export const useCreateCrmLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<CrmLead> & { full_name: string }) => {
      const { data, error } = await supabase
        .from("crm_leads")
        .insert(input as any)
        .select()
        .single();
      if (error) throw error;
      return data as CrmLead;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
      toast.success("Lead criado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useUpdateCrmLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CrmLead> & { id: string }) => {
      const { data, error } = await supabase
        .from("crm_leads")
        .update(updates as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as CrmLead;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
      qc.invalidateQueries({ queryKey: ["crm-lead", data.id] });
      toast.success("Lead atualizado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useCrmLeadByBrandClient = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["crm-lead-by-brand-client", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return null;
      const { data, error } = await supabase
        .from("crm_leads")
        .select("*")
        .eq("related_brand_client_id", brandClientId)
        .maybeSingle();
      if (error) throw error;
      return data as CrmLead | null;
    },
    enabled: !!brandClientId,
  });
};
