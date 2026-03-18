import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type CrmActivityType = 'call' | 'whatsapp' | 'email' | 'meeting' | 'note' | 'status_change';

export interface CrmActivity {
  id: string;
  lead_id: string;
  created_at: string;
  type: CrmActivityType;
  summary: string;
  metadata: Record<string, any>;
}

export const ACTIVITY_TYPE_LABELS: Record<CrmActivityType, string> = {
  call: 'Ligação',
  whatsapp: 'WhatsApp',
  email: 'Email',
  meeting: 'Reunião',
  note: 'Nota',
  status_change: 'Mudança de Status',
};

export const ACTIVITY_TYPE_ICONS: Record<CrmActivityType, string> = {
  call: '📞',
  whatsapp: '💬',
  email: '📧',
  meeting: '🤝',
  note: '📝',
  status_change: '🔄',
};

export const useCrmActivities = (leadId: string | undefined) => {
  return useQuery({
    queryKey: ["crm-activities", leadId],
    queryFn: async () => {
      if (!leadId) return [];
      const { data, error } = await supabase
        .from("crm_activities")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as CrmActivity[];
    },
    enabled: !!leadId,
  });
};

export const useCreateCrmActivity = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { lead_id: string; type: CrmActivityType; summary: string; metadata?: Record<string, any> }) => {
      const { data, error } = await supabase
        .from("crm_activities")
        .insert(input as any)
        .select()
        .single();
      if (error) throw error;
      
      // Update last_contact_at on the lead
      if (input.type !== 'note' && input.type !== 'status_change') {
        await supabase
          .from("crm_leads")
          .update({ last_contact_at: new Date().toISOString() } as any)
          .eq("id", input.lead_id);
      }
      
      return data as CrmActivity;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["crm-activities", data.lead_id] });
      qc.invalidateQueries({ queryKey: ["crm-leads"] });
      qc.invalidateQueries({ queryKey: ["crm-lead", data.lead_id] });
      toast.success("Atividade registrada!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
