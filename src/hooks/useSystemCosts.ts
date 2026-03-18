import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface ServiceCost {
  name: string;
  category: "api" | "infrastructure";
  available: boolean;
  usage: number;
  limit: number;
  unit: string;
  estimatedCostUsd: number;
  tier: string;
  status: "healthy" | "warning" | "critical" | "unavailable";
}

export interface SystemCosts {
  services: ServiceCost[];
  totalEstimatedCostUsd: number;
  totalApiCostUsd: number;
  totalInfraCostUsd: number;
  updatedAt: string;
}

export function useSystemCosts() {
  return useQuery({
    queryKey: ["system-costs"],
    queryFn: async (): Promise<SystemCosts> => {
      const { data, error } = await supabase.functions.invoke("get-system-costs");

      if (error) {
        console.error("Failed to fetch system costs:", error);
        throw error;
      }

      return data;
    },
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}
