import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

interface SystemCosts {
  services: ServiceCost[];
  totalEstimatedCostUsd: number;
  totalApiCostUsd: number;
  totalInfraCostUsd: number;
  updatedAt: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const services: ServiceCost[] = [];

    // --- ElevenLabs ---
    const elevenlabsApiKey = Deno.env.get("ELEVENLABS_API_KEY");
    if (elevenlabsApiKey) {
      try {
        const response = await fetch("https://api.elevenlabs.io/v1/user", {
          headers: { "xi-api-key": elevenlabsApiKey },
        });

        if (response.ok) {
          const data = await response.json();
          const sub = data.subscription || {};
          const used = sub.character_count || 0;
          const limit = sub.character_limit || 0;
          const tier = sub.tier || "unknown";
          const usagePercent = limit > 0 ? used / limit : 0;

          // Estimate cost based on tier
          const tierCosts: Record<string, number> = {
            free: 0,
            starter: 5,
            creator: 22,
            pro: 99,
            scale: 330,
            business: 660,
          };
          const estimatedCost = tierCosts[tier] || 0;

          services.push({
            name: "ElevenLabs",
            category: "api",
            available: true,
            usage: used,
            limit,
            unit: "caracteres",
            estimatedCostUsd: estimatedCost,
            tier,
            status: usagePercent > 0.9 ? "critical" : usagePercent > 0.7 ? "warning" : "healthy",
          });
        } else {
          services.push({
            name: "ElevenLabs",
            category: "api",
            available: false,
            usage: 0, limit: 0, unit: "caracteres",
            estimatedCostUsd: 0, tier: "error",
            status: "unavailable",
          });
        }
      } catch (error) {
        console.error("ElevenLabs error:", error);
        services.push({
          name: "ElevenLabs",
          category: "api",
          available: false,
          usage: 0, limit: 0, unit: "caracteres",
          estimatedCostUsd: 0, tier: "error",
          status: "unavailable",
        });
      }
    }

    // --- HeyGen ---
    const heygenApiKey = Deno.env.get("HEYGEN_API_KEY");
    if (heygenApiKey) {
      try {
        const response = await fetch("https://api.heygen.com/v2/user/remaining_quota", {
          headers: { "X-Api-Key": heygenApiKey },
        });

        if (response.ok) {
          const data = await response.json();
          const remaining = data.data?.remaining_quota || 0;
          // HeyGen API Pro: $49/month for 100 credits
          // HeyGen Scale: $450/month
          const estimatedCost = remaining > 100 ? 450 : 49;

          services.push({
            name: "HeyGen",
            category: "api",
            available: true,
            usage: Math.max(0, 100 - remaining),
            limit: 100,
            unit: "créditos de vídeo",
            estimatedCostUsd: estimatedCost,
            tier: remaining > 100 ? "scale" : "api_pro",
            status: remaining < 10 ? "critical" : remaining < 30 ? "warning" : "healthy",
          });
        } else {
          services.push({
            name: "HeyGen",
            category: "api",
            available: false,
            usage: 0, limit: 0, unit: "créditos de vídeo",
            estimatedCostUsd: 0, tier: "error",
            status: "unavailable",
          });
        }
      } catch (error) {
        console.error("HeyGen error:", error);
        services.push({
          name: "HeyGen",
          category: "api",
          available: false,
          usage: 0, limit: 0, unit: "créditos de vídeo",
          estimatedCostUsd: 0, tier: "error",
          status: "unavailable",
        });
      }
    }

    // --- Runway ML ---
    const runwayApiKey = Deno.env.get("RUNWAY_API_KEY");
    if (runwayApiKey) {
      try {
        const response = await fetch("https://api.dev.runwayml.com/v1/credits", {
          headers: {
            Authorization: `Bearer ${runwayApiKey}`,
            "X-Runway-Version": "2024-11-06",
          },
        });

        if (response.ok) {
          const data = await response.json();
          const balance = data.credits || data.credit_balance || data.remaining || 0;
          // Runway standard: $0.05 per credit, plans vary
          const estimatedCost = balance > 0 ? 15 : 0; // Standard plan ~$15/month

          services.push({
            name: "Runway ML",
            category: "api",
            available: true,
            usage: 0,
            limit: balance,
            unit: "créditos",
            estimatedCostUsd: estimatedCost,
            tier: "standard",
            status: balance < 50 ? "critical" : balance < 200 ? "warning" : "healthy",
          });
        } else {
          services.push({
            name: "Runway ML",
            category: "api",
            available: false,
            usage: 0, limit: 0, unit: "créditos",
            estimatedCostUsd: 0, tier: "error",
            status: "unavailable",
          });
        }
      } catch (error) {
        console.error("Runway error:", error);
        services.push({
          name: "Runway ML",
          category: "api",
          available: false,
          usage: 0, limit: 0, unit: "créditos",
          estimatedCostUsd: 0, tier: "error",
          status: "unavailable",
        });
      }
    }

    // --- Google VEO-3 (estimate from video_jobs) ---
    const googleApiKey = Deno.env.get("GOOGLE_API_KEY");
    if (googleApiKey) {
      try {
        // Count video jobs this month to estimate cost
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const { count } = await supabase
          .from("video_jobs")
          .select("*", { count: "exact", head: true })
          .gte("created_at", startOfMonth.toISOString())
          .eq("status", "completed");

        const jobCount = count || 0;
        // VEO-3 Fast: $0.15/second, average 6 seconds per video
        const estimatedCost = jobCount * 6 * 0.15;

        services.push({
          name: "Google VEO-3",
          category: "api",
          available: true,
          usage: jobCount,
          limit: 0, // no hard limit, pay-per-use
          unit: "vídeos gerados",
          estimatedCostUsd: estimatedCost,
          tier: "pay-per-use",
          status: estimatedCost > 100 ? "warning" : "healthy",
        });
      } catch (error) {
        console.error("Google VEO error:", error);
        services.push({
          name: "Google VEO-3",
          category: "api",
          available: true,
          usage: 0, limit: 0, unit: "vídeos gerados",
          estimatedCostUsd: 0, tier: "pay-per-use",
          status: "healthy",
        });
      }
    }

    // --- Supabase (infrastructure - fixed cost) ---
    services.push({
      name: "Supabase",
      category: "infrastructure",
      available: true,
      usage: 0,
      limit: 0,
      unit: "projeto",
      estimatedCostUsd: 25, // Pro plan $25/month
      tier: "pro",
      status: "healthy",
    });

    // --- Meta/Instagram API (free) ---
    services.push({
      name: "Meta / Instagram",
      category: "api",
      available: true,
      usage: 0,
      limit: 0,
      unit: "chamadas",
      estimatedCostUsd: 0,
      tier: "gratuito",
      status: "healthy",
    });

    // Calculate totals
    const totalApiCostUsd = services
      .filter((s) => s.category === "api")
      .reduce((sum, s) => sum + s.estimatedCostUsd, 0);

    const totalInfraCostUsd = services
      .filter((s) => s.category === "infrastructure")
      .reduce((sum, s) => sum + s.estimatedCostUsd, 0);

    const result: SystemCosts = {
      services,
      totalEstimatedCostUsd: totalApiCostUsd + totalInfraCostUsd,
      totalApiCostUsd,
      totalInfraCostUsd,
      updatedAt: new Date().toISOString(),
    };

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching system costs:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
