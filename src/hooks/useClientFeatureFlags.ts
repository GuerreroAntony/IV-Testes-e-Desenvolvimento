import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Canonical feature flag keys (as defined in settings table).
 * Each has a list of legacy aliases for backward compatibility.
 */
const FLAG_ALIASES: Record<string, string[]> = {
  feature_agency_module: ["feature_agency"],
  feature_brand_guide: [],
  feature_creative_bank: [],
  feature_briefs: [],
  feature_contracts: [],
  feature_influencer_life: [],
};

export interface ResolvedFeatureFlags {
  feature_agency_module: boolean;
  feature_brand_guide: boolean;
  feature_creative_bank: boolean;
  feature_briefs: boolean;
  feature_contracts: boolean;
  feature_influencer_life: boolean;
}

interface FlagResolution {
  canonical: string;
  resolvedFrom: string;
  value: boolean;
}

/**
 * Resolves feature flags for a brand client, using canonical keys with fallback
 * to legacy aliases. Logs which flag key was actually used.
 *
 * Priority: canonical key > alias keys > false (default)
 */
export function useClientFeatureFlags(brandClientId: string | undefined) {
  return useQuery<ResolvedFeatureFlags>({
    queryKey: ["client-feature-flags-resolved", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return getDefaultFlags();

      // Fetch all flags for this client in a single query
      const { data, error } = await supabase
        .from("brand_feature_flags")
        .select("flag_key, enabled")
        .eq("brand_client_id", brandClientId);

      if (error) {
        console.error("[useClientFeatureFlags] Error fetching flags:", error);
        return getDefaultFlags();
      }

      // Build lookup map from raw flags
      const rawFlags: Record<string, boolean> = {};
      data?.forEach((f: any) => {
        rawFlags[f.flag_key] = f.enabled;
      });

      // Resolve each canonical flag with fallback
      const resolutions: FlagResolution[] = [];
      const resolved: Record<string, boolean> = {};

      for (const [canonical, aliases] of Object.entries(FLAG_ALIASES)) {
        let value = false;
        let resolvedFrom = "default";

        // Check canonical key first
        if (canonical in rawFlags) {
          value = rawFlags[canonical];
          resolvedFrom = canonical;
        } else {
          // Check aliases
          for (const alias of aliases) {
            if (alias in rawFlags) {
              value = rawFlags[alias];
              resolvedFrom = alias;
              break;
            }
          }
        }

        resolved[canonical] = value;
        resolutions.push({ canonical, resolvedFrom, value });
      }

      // Log resolutions for audit (only non-default ones)
      const activeResolutions = resolutions.filter(r => r.resolvedFrom !== "default");
      if (activeResolutions.length > 0) {
        console.log(
          `[FeatureFlags] brand_client=${brandClientId}`,
          activeResolutions.map(r =>
            `${r.canonical}=${r.value} (from: ${r.resolvedFrom})`
          ).join(", ")
        );
      }

      return resolved as unknown as ResolvedFeatureFlags;
    },
    enabled: !!brandClientId,
  });
}

function getDefaultFlags(): ResolvedFeatureFlags {
  return {
    feature_agency_module: true,
    feature_brand_guide: false,
    feature_creative_bank: true,
    feature_briefs: false,
    feature_contracts: false,
    feature_influencer_life: false,
  };
}
