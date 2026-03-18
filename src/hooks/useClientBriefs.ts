import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface BriefQuestion {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "multi-select";
  options?: string[];
  required?: boolean;
}

export interface ClientBrief {
  id: string;
  brand_client_id: string;
  status: string;
  questions_json: any;
  answers_json: any;
  submitted_at: string | null;
  created_at: string;
}

export interface QuoteLineItem {
  description: string;
  qty: number;
  unit_price_cents: number;
  total_cents: number;
}

export interface ClientQuote {
  id: string;
  brand_client_id: string;
  brief_id: string | null;
  status: string;
  line_items_json: any;
  total_brl_cents: number;
  notes: string | null;
  sent_at: string | null;
  accepted_at: string | null;
  created_by_admin_user_id: string | null;
  created_at: string;
}

// Default briefing questions — Briefing Estratégico v2
export const DEFAULT_BRIEF_QUESTIONS: BriefQuestion[] = [
  // 1. Sobre a empresa ou pessoa
  { id: "company_name", label: "Qual é o nome da empresa ou da marca pessoal?", type: "text", required: true },
  { id: "company_description", label: "Em poucas palavras, como você descreveria o que vocês fazem hoje?", type: "textarea", required: true },
  { id: "target_audience_type", label: "Quem é o público principal que vocês querem atingir?", type: "select", options: ["Consumidor final", "Empresas", "Ambos"], required: true },

  // 2. Objetivo com o Influencer
  { id: "main_objective", label: "Qual é o principal objetivo ao criar um influencer com a Influencer OS?", type: "multi-select", options: ["Fortalecer a marca", "Gerar vendas", "Produzir conteúdo em escala", "Ter presença digital constante", "Atendimento ou relacionamento com clientes", "Ainda não tenho certeza"], required: true },
  { id: "main_channels", label: "Onde você imagina esse influencer atuando principalmente?", type: "multi-select", options: ["Instagram", "TikTok", "WhatsApp", "Campanhas publicitárias", "Todos os canais acima"], required: true },

  // 3. Tipo de Influencer
  { id: "influencer_type", label: "O que faz mais sentido para você neste momento?", type: "select", options: ["Influencer Virtual criado do zero", "Gêmeo Digital de uma pessoa real", "Ainda não sei — quero recomendação estratégica"], required: true },
  { id: "digital_twin_role", label: "Caso seja um gêmeo digital, quem será representado?", type: "select", options: ["Fundador(a)", "Porta-voz da marca", "Especialista / executivo", "Outro"] },

  // 4. Personalidade e posicionamento
  { id: "perceived_personality", label: "Como você gostaria que esse influencer fosse percebido?", type: "multi-select", options: ["Profissional e institucional", "Próximo e humano", "Inspirador", "Educacional", "Ousado / disruptivo"], required: true },
  { id: "content_restrictions", label: "Existe algum tipo de conteúdo que não deve ser feito de forma alguma?", type: "multi-select", options: ["Política", "Humor", "Promoções agressivas", "Exposição pessoal", "Outro"] },

  // 5. Conteúdo e frequência
  { id: "current_content_production", label: "Hoje, você já produz conteúdo com frequência?", type: "select", options: ["Sim, internamente", "Sim, com agência", "Não, ou de forma pontual"], required: true },
  { id: "content_pain_points", label: "O que mais te incomoda no processo atual de criação de conteúdo?", type: "multi-select", options: ["Falta de constância", "Custo", "Tempo", "Falta de estratégia", "Qualidade dos criativos"] },
  { id: "ideal_weekly_content", label: "Quantos conteúdos você imagina por semana, idealmente?", type: "select", options: ["3 a 5", "5 a 10", "Conteúdo diário", "Ainda não sei"] },

  // 6. Agência e criação de campanhas
  { id: "current_agency", label: "Hoje, você já trabalha com alguma agência de marketing ou publicidade?", type: "select", options: ["Sim", "Não", "Já trabalhei, mas não trabalho mais"] },
  { id: "platform_interest", label: "Se tivesse uma plataforma capaz de criar campanhas, anúncios, materiais digitais e até impressos, com ou sem influencer, isso faria sentido para você?", type: "select", options: ["Sim, totalmente", "Talvez, dependendo do custo", "Não, prefiro agência tradicional"] },
  { id: "material_needs", label: "Que tipo de material você mais precisa hoje?", type: "multi-select", options: ["Posts e vídeos para redes sociais", "Anúncios pagos", "Materiais institucionais", "Materiais impressos (panfleto, cartão, etc.)", "Todos"] },

  // 7. Expectativas e sucesso
  { id: "success_metrics", label: "O que faria você considerar esse projeto um sucesso em 3 a 6 meses?", type: "multi-select", options: ["Crescimento de marca", "Engajamento", "Leads ou vendas", "Redução de custo com marketing", "Organização e escala do conteúdo"], required: true },
  { id: "benchmark_references", label: "Existe algum benchmark, referência ou marca que você admira hoje?", type: "textarea" },

  // 8. Observações finais
  { id: "additional_notes", label: "Existe algo importante que você acha que deveríamos saber antes de criar esse influencer?", type: "textarea" },
];

// ─── Client-side hooks ───

export const useClientBrief = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-brief", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return null;
      const { data, error } = await supabase
        .from("client_briefs")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as ClientBrief | null;
    },
    enabled: !!brandClientId,
  });
};

export const useCreateBrief = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { brand_client_id: string; questions_json: BriefQuestion[] }) => {
      const { data, error } = await supabase
        .from("client_briefs")
        .insert({
          brand_client_id: input.brand_client_id,
          questions_json: input.questions_json as any,
          status: "draft",
        })
        .select()
        .single();
      if (error) throw error;
      return data as ClientBrief;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-brief", vars.brand_client_id] });
    },
  });
};

export const useSaveBriefDraft = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string; answers_json: Record<string, string> }) => {
      const { error } = await supabase
        .from("client_briefs")
        .update({ answers_json: input.answers_json as any })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-brief", vars.brand_client_id] });
      toast.success("Rascunho salvo!");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};

export const useSubmitBrief = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string; answers_json: Record<string, string> }) => {
      const { error } = await supabase
        .from("client_briefs")
        .update({
          answers_json: input.answers_json as any,
          status: "submitted",
          submitted_at: new Date().toISOString(),
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-brief", vars.brand_client_id] });
      toast.success("Briefing enviado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao enviar: ${e.message}`),
  });
};

// ─── Admin-side hooks ───

export const useAdminBriefs = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["admin-briefs", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data, error } = await supabase
        .from("client_briefs")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as ClientBrief[];
    },
    enabled: !!brandClientId,
  });
};

export const useAdminQuotes = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["admin-quotes", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data, error } = await supabase
        .from("client_quotes")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as ClientQuote[];
    },
    enabled: !!brandClientId,
  });
};

export const useCreateQuote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      brief_id: string | null;
      line_items_json: QuoteLineItem[];
      total_brl_cents: number;
      notes: string;
    }) => {
      const { data, error } = await supabase
        .from("client_quotes")
        .insert({
          brand_client_id: input.brand_client_id,
          brief_id: input.brief_id,
          line_items_json: input.line_items_json as any,
          total_brl_cents: input.total_brl_cents,
          notes: input.notes,
          status: "draft",
        })
        .select()
        .single();
      if (error) throw error;
      return data as ClientQuote;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-quotes", vars.brand_client_id] });
      toast.success("Orçamento criado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useSendQuote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      const { error } = await supabase
        .from("client_quotes")
        .update({ status: "sent", sent_at: new Date().toISOString() })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-quotes", vars.brand_client_id] });
      toast.success("Orçamento enviado ao cliente!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

// ─── Client quote acceptance ───

export const useClientQuotes = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-quotes", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data, error } = await supabase
        .from("client_quotes")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .in("status", ["sent", "accepted", "rejected"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as ClientQuote[];
    },
    enabled: !!brandClientId,
  });
};

export const useAcceptQuote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      const { error } = await supabase
        .from("client_quotes")
        .update({ status: "accepted", accepted_at: new Date().toISOString() })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-quotes", vars.brand_client_id] });
      toast.success("Orçamento aceito!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useReopenBrief = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      const { error } = await supabase
        .from("client_briefs")
        .update({ status: "draft" })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-brief", vars.brand_client_id] });
      queryClient.invalidateQueries({ queryKey: ["admin-briefs", vars.brand_client_id] });
      queryClient.invalidateQueries({ queryKey: ["onboarding-brief", vars.brand_client_id] });
      toast.success("Briefing reaberto para edição!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useAdminSaveBrief = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string; answers_json: Record<string, string> }) => {
      const { error } = await supabase
        .from("client_briefs")
        .update({ answers_json: input.answers_json as any })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-briefs", vars.brand_client_id] });
      queryClient.invalidateQueries({ queryKey: ["client-brief", vars.brand_client_id] });
      toast.success("Briefing salvo!");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });
};

export const useRejectQuote = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      const { error } = await supabase
        .from("client_quotes")
        .update({ status: "rejected" })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["client-quotes", vars.brand_client_id] });
      toast.success("Orçamento recusado.");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
