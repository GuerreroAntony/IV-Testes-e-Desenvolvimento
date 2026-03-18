import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface IntegrationCredits {
  elevenlabs: {
    available: boolean;
    characterCount: number;
    characterLimit: number;
    remainingCharacters: number;
    tier: string;
  } | null;
  heygen: {
    available: boolean;
    remainingQuota: number;
  } | null;
  runway: {
    available: boolean;
    creditBalance: number;
  } | null;
}

export function useIntegrationCredits() {
  return useQuery({
    queryKey: ["integration-credits"],
    queryFn: async (): Promise<IntegrationCredits> => {
      const { data, error } = await supabase.functions.invoke("get-integration-credits");
      
      if (error) {
        console.error("Failed to fetch integration credits:", error);
        throw error;
      }
      
      return data;
    },
    staleTime: 60 * 1000, // 1 minute
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });
}

export function formatCredits(value: number): string {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return value.toFixed(1);
}
