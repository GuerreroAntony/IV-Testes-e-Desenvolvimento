import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ORAContentPayload {
  date: string;
  theme: string;
  ora_banner_image_url: string | null;
  ora_banner_copy: string;
  cta_text: string;
  notification_base_copy: string;
  deep_link: string;
  similarity_score?: number | null;
}

export interface ORAContentItem {
  id: string;
  date: string;
  status: string;
  payload: ORAContentPayload;
  created_at: string;
  last_error: string | null;
}

export function useORAContent(limit = 10) {
  return useQuery({
    queryKey: ["ora-content", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("angelica_daily_outbox")
        .select("*")
        .order("date", { ascending: false })
        .limit(limit);

      if (error) throw error;
      
      return (data || []).map(item => ({
        ...item,
        payload: item.payload as unknown as ORAContentPayload
      })) as ORAContentItem[];
    },
  });
}
