import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

/**
 * Hook to ensure the current user has a specific role.
 * Adds the role if they don't have it yet.
 */
export function useEnsureRole() {
  const { user } = useCreatorAuth();

  const ensureRole = useCallback(async (role: "creator" | "advertiser") => {
    if (!user) return { success: false, error: "Not authenticated" };

    try {
      // Check if user already has this role
      const { data: existingRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.id)
        .eq("role", role)
        .maybeSingle();

      if (existingRole) {
        // Already has the role
        return { success: true, alreadyHad: true };
      }

      // Add the role
      const { error } = await supabase
        .from("user_roles")
        .insert({ user_id: user.id, role });

      if (error) {
        console.error("Error adding role:", error);
        return { success: false, error: error.message };
      }

      return { success: true, alreadyHad: false };
    } catch (err) {
      console.error("Error in ensureRole:", err);
      return { success: false, error: "Unexpected error" };
    }
  }, [user]);

  return { ensureRole };
}
