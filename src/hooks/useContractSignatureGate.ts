import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";

/**
 * Hook that checks whether the current brand client needs to sign a contract
 * before accessing new modules (Agency, Image Bank, Brand Guide, Briefing, Life).
 *
 * Returns:
 * - isGated: true if signature is required but not yet signed
 * - isLoading: true while checking
 * - hasSentContract: true if there's a pending contract to sign
 * - hasSignedContract: true if any contract is signed
 */
export function useContractSignatureGate() {
  const { brandClient } = useBrandClientAuth();
  const brandClientId = brandClient?.id;

  // 1. Check if "require_contract_signature" flag is ON for this client
  const { data: flagData, isLoading: flagLoading } = useQuery({
    queryKey: ["client-signature-flag", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return null;
      const { data, error } = await supabase
        .from("brand_feature_flags")
        .select("enabled")
        .eq("brand_client_id", brandClientId)
        .eq("flag_key", "require_contract_signature")
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!brandClientId,
  });

  const signatureRequired = flagData?.enabled ?? false;

  // 2. Check contracts for this client
  const { data: contracts, isLoading: contractsLoading } = useQuery({
    queryKey: ["client-contracts-gate", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data, error } = await supabase
        .from("client_contracts")
        .select("id, status")
        .eq("brand_client_id", brandClientId)
        .in("status", ["sent", "signed"])
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!brandClientId && signatureRequired,
  });

  const hasSentContract = contracts?.some((c) => c.status === "sent") ?? false;
  const hasSignedContract = contracts?.some((c) => c.status === "signed") ?? false;

  // Gate is active only if flag is ON AND no signed contract exists
  const isGated = signatureRequired && !hasSignedContract;

  return {
    isGated,
    isLoading: flagLoading || (signatureRequired && contractsLoading),
    hasSentContract,
    hasSignedContract,
    signatureRequired,
  };
}
