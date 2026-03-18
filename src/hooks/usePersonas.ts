import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Persona } from "@/types/database";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";

export function usePersona(influencerId: string) {
  return useQuery({
    queryKey: ["persona", influencerId],
    queryFn: async () => {
      // Admin dashboard uses password-gated admin sessions (not standard auth).
      // When that gate is active, the browser is effectively anonymous and RLS hides personas.
      // So we fetch via a server-side function validated by the admin gate.
      const sessionToken = getAdminSessionToken();
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-personas", {
          body: { action: "get", sessionToken, influencerId },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        return (((data as any)?.persona ?? null) as Persona | null);
      }

      const { data, error } = await supabase
        .from("personas")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as Persona | null;
    },
    enabled: !!influencerId,
  });
}

export function useUpdatePersona() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ influencerId, data }: { influencerId: string; data: Partial<Persona> }) => {
      const { error } = await supabase
        .from("personas")
        .update(data)
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["persona", influencerId] });
      toast.success("Persona updated successfully");
    },
    onError: (error) => {
      toast.error("Failed to update persona");
      console.error(error);
    },
  });
}
