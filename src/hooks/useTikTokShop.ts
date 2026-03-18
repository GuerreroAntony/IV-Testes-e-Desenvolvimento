import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TikTokProduct {
  id: string;
  influencer_id: string;
  tiktok_product_id: string;
  title: string | null;
  description: string | null;
  status: string;
  price_amount: number;
  price_currency: string;
  image_url: string | null;
  category: string | null;
  inventory_count: number;
  product_url: string | null;
  synced_at: string;
  created_at: string;
}

export interface TikTokOrder {
  id: string;
  influencer_id: string;
  tiktok_order_id: string;
  status: string;
  total_amount: number;
  currency: string;
  buyer_username: string | null;
  buyer_message: string | null;
  items: any[];
  shipping_info: any;
  payment_info: any;
  order_created_at: string | null;
  synced_at: string;
  created_at: string;
}

export function useTikTokProducts(influencerId?: string) {
  return useQuery({
    queryKey: ["tiktok-products", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("tiktok_shop_products")
        .select("*")
        .order("synced_at", { ascending: false });

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TikTokProduct[];
    },
    staleTime: 60 * 1000,
  });
}

export function useTikTokOrders(influencerId?: string) {
  return useQuery({
    queryKey: ["tiktok-orders", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("tiktok_shop_orders")
        .select("*")
        .order("order_created_at", { ascending: false })
        .limit(100);

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TikTokOrder[];
    },
    staleTime: 60 * 1000,
  });
}

export function useSyncTikTokShop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ influencerId, syncType }: { influencerId: string; syncType?: string }) => {
      const { data, error } = await supabase.functions.invoke("tiktok-shop-sync", {
        body: { influencerId, syncType: syncType || "all" },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tiktok-products"] });
      queryClient.invalidateQueries({ queryKey: ["tiktok-orders"] });
    },
  });
}
