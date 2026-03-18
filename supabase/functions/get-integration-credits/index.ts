import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const credits: IntegrationCredits = {
      elevenlabs: null,
      heygen: null,
      runway: null,
    };

    // Fetch ElevenLabs credits
    const elevenlabsApiKey = Deno.env.get("ELEVENLABS_API_KEY");
    if (elevenlabsApiKey) {
      try {
        const response = await fetch("https://api.elevenlabs.io/v1/user", {
          headers: {
            "xi-api-key": elevenlabsApiKey,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          const subscription = data.subscription || {};
          credits.elevenlabs = {
            available: true,
            characterCount: subscription.character_count || 0,
            characterLimit: subscription.character_limit || 0,
            remainingCharacters: (subscription.character_limit || 0) - (subscription.character_count || 0),
            tier: subscription.tier || "unknown",
          };
        } else {
          const errorText = await response.text();
          console.error("ElevenLabs API error:", response.status, errorText);
          credits.elevenlabs = {
            available: false,
            characterCount: 0,
            characterLimit: 0,
            remainingCharacters: 0,
            tier: "error",
          };
        }
      } catch (error) {
        console.error("ElevenLabs fetch error:", error);
      }
    }

    // Fetch HeyGen credits
    const heygenApiKey = Deno.env.get("HEYGEN_API_KEY");
    if (heygenApiKey) {
      try {
        const response = await fetch("https://api.heygen.com/v2/user/remaining_quota", {
          headers: {
            "X-Api-Key": heygenApiKey,
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          credits.heygen = {
            available: true,
            remainingQuota: data.data?.remaining_quota || 0,
          };
        } else {
          const errorText = await response.text();
          console.error("HeyGen API error:", response.status, errorText);
          credits.heygen = {
            available: false,
            remainingQuota: 0,
          };
        }
      } catch (error) {
        console.error("HeyGen fetch error:", error);
      }
    }

    // Fetch Runway credits - using the correct endpoint
    const runwayApiKey = Deno.env.get("RUNWAY_API_KEY");
    if (runwayApiKey) {
      try {
        // Runway API uses different auth - try with X-Runway-Api-Key header
        const response = await fetch("https://api.dev.runwayml.com/v1/credits", {
          headers: {
            "Authorization": `Bearer ${runwayApiKey}`,
            "X-Runway-Version": "2024-11-06",
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          credits.runway = {
            available: true,
            creditBalance: data.credits || data.credit_balance || data.remaining || 0,
          };
        } else {
          const errorText = await response.text();
          console.error("Runway API error:", response.status, errorText);
          credits.runway = {
            available: false,
            creditBalance: 0,
          };
        }
      } catch (error) {
        console.error("Runway fetch error:", error);
      }
    }

    return new Response(JSON.stringify(credits), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error fetching integration credits:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
