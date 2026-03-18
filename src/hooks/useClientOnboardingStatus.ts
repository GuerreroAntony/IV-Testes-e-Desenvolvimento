import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type StepStatus = "locked" | "pending" | "active" | "done";

export interface OnboardingStep {
  key: "briefing" | "proposal" | "contract" | "financial";
  status: StepStatus;
  label: string;
  description: string;
}

export interface OnboardingData {
  briefing: any | null;
  proposal: any | null;
  contract: any | null;
  subscription: any | null;
}

export interface OnboardingResult {
  steps: OnboardingStep[];
  isComplete: boolean;
  isLoading: boolean;
  data: OnboardingData;
}

/**
 * Calculates the onboarding status for each step.
 * Soft-lock: future steps are visible but disabled until previous step is done.
 *
 * Flow: Briefing → Proposta → Contrato → Financeiro
 */
export function useClientOnboardingStatus(
  brandClientId: string | undefined,
  subscription: any | null
): OnboardingResult {
  // 1. Fetch latest brief
  const { data: briefing, isLoading: briefLoading } = useQuery({
    queryKey: ["onboarding-brief", brandClientId],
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
      return data;
    },
    enabled: !!brandClientId,
  });

  // 2. Fetch latest quote (sent or accepted)
  const { data: proposal, isLoading: proposalLoading } = useQuery({
    queryKey: ["onboarding-quote", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return null;
      const { data, error } = await supabase
        .from("client_quotes")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .in("status", ["sent", "accepted", "rejected"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!brandClientId,
  });

  // 3. Fetch latest contract (sent or signed)
  const { data: contract, isLoading: contractLoading } = useQuery({
    queryKey: ["onboarding-contract", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return null;
      const { data, error } = await supabase
        .from("client_contracts")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .in("status", ["sent", "signed"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!brandClientId,
  });

  const isLoading = briefLoading || proposalLoading || contractLoading;

  // Calculate step statuses
  const briefingStatus = getBriefingStatus(briefing);
  const proposalStatus = getProposalStatus(proposal, briefingStatus);
  const contractStatus = getContractStatus(contract, proposalStatus);
  const financialStatus = getFinancialStatus(subscription, contractStatus);

  const steps: OnboardingStep[] = [
    {
      key: "briefing",
      status: briefingStatus,
      label: "Briefing",
      description: briefingStatus === "done"
        ? "Briefing respondido"
        : briefingStatus === "active"
        ? "Preencha o questionário"
        : "Questionário de setup",
    },
    {
      key: "proposal",
      status: proposalStatus,
      label: "Proposta",
      description: proposalStatus === "done"
        ? "Proposta aceita"
        : proposalStatus === "active"
        ? "Proposta aguardando aceite"
        : "Proposta comercial",
    },
    {
      key: "contract",
      status: contractStatus,
      label: "Contrato",
      description: contractStatus === "done"
        ? "Contrato assinado"
        : contractStatus === "active"
        ? "Assine o contrato"
        : "Contrato de prestação",
    },
    {
      key: "financial",
      status: financialStatus,
      label: "Financeiro",
      description: financialStatus === "done"
        ? "Plano ativo"
        : financialStatus === "active"
        ? "Regularize seu plano"
        : "Detalhes do plano",
    },
  ];

  const isComplete = steps.every((s) => s.status === "done");

  return {
    steps,
    isComplete,
    isLoading,
    data: {
      briefing,
      proposal,
      contract,
      subscription,
    },
  };
}

function getBriefingStatus(briefing: any | null): StepStatus {
  if (!briefing) return "pending"; // No brief created yet, admin hasn't sent
  if (briefing.status === "submitted") return "done";
  // draft = client can fill it
  return "active";
}

function getProposalStatus(proposal: any | null, prevStatus: StepStatus): StepStatus {
  if (prevStatus !== "done") return "locked";
  if (!proposal) return "pending";
  if (proposal.status === "accepted") return "done";
  if (proposal.status === "sent") return "active";
  // rejected
  return "pending";
}

function getContractStatus(contract: any | null, prevStatus: StepStatus): StepStatus {
  if (prevStatus !== "done") return "locked";
  if (!contract) return "pending";
  if (contract.status === "signed") return "done";
  if (contract.status === "sent") return "active";
  return "pending";
}

function getFinancialStatus(subscription: any | null, prevStatus: StepStatus): StepStatus {
  if (prevStatus !== "done") return "locked";
  if (!subscription) return "pending";
  if (subscription.status === "active") return "done";
  // grace or suspended
  return "active";
}
