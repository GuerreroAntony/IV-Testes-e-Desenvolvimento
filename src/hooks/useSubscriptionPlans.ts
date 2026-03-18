import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface SubscriptionPlan {
  id: string;
  name: string;
  price_cents: number;
  posts_per_week: number;
  static_posts_per_month: number;
  reels_per_month: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UpdatePlanData {
  id: string;
  name?: string;
  price_cents?: number;
  static_posts_per_month?: number;
  reels_per_month?: number;
  description?: string;
}

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ["subscription-plans"],
    queryFn: async (): Promise<SubscriptionPlan[]> => {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("price_cents", { ascending: true });

      if (error) {
        console.error("Error fetching subscription plans:", error);
        throw error;
      }

      // Map DB response to our interface (handle new columns that may not be in generated types yet)
      return (data || []).map((plan: any) => ({
        id: plan.id,
        name: plan.name,
        price_cents: plan.price_cents,
        posts_per_week: plan.posts_per_week,
        static_posts_per_month: plan.static_posts_per_month ?? 12,
        reels_per_month: plan.reels_per_month ?? 8,
        description: plan.description,
        is_active: plan.is_active,
        created_at: plan.created_at,
        updated_at: plan.updated_at ?? plan.created_at,
      }));
    },
    staleTime: 60 * 1000, // 1 minute
    refetchOnMount: "always",
  });
}

export function useUpdateSubscriptionPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (planData: UpdatePlanData) => {
      const { id, ...updates } = planData;
      
      console.log("Updating plan:", id, "with:", updates);
      
      // Use maybeSingle to avoid error when no row is returned
      const { data, error } = await supabase
        .from("subscription_plans")
        .update(updates as any)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) {
        console.error("Error updating subscription plan:", error);
        throw error;
      }

      // If no data returned, the id might not exist - try upsert pattern
      if (!data) {
        console.warn("No plan found with id:", id, "- checking by name");
        
        // Try to find by name mapping (id might be display name like "Starter")
        const planNameMap: Record<string, string> = {
          'Starter': 'basic',
          'Growth': 'intermediate', 
          'Pro': 'advanced'
        };
        
        const dbId = planNameMap[id] || id;
        
        const { data: retryData, error: retryError } = await supabase
          .from("subscription_plans")
          .update(updates as any)
          .eq("id", dbId)
          .select()
          .maybeSingle();
          
        if (retryError) {
          console.error("Error on retry update:", retryError);
          throw retryError;
        }
        
        if (!retryData) {
          throw new Error(`Plano não encontrado: ${id}`);
        }
        
        return retryData;
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscription-plans"] });
      toast.success("Plano atualizado com sucesso!");
    },
    onError: (error) => {
      console.error("Failed to update plan:", error);
      toast.error("Erro ao atualizar plano");
    },
  });
}

// Helper to format cents to BRL
export function formatPriceBRL(cents: number): string {
  return `R$ ${(cents / 100).toFixed(0)}`;
}

// Helper to get price per month string
export function formatPricePerMonth(cents: number): string {
  return `R$ ${(cents / 100).toFixed(0)}/mês`;
}
