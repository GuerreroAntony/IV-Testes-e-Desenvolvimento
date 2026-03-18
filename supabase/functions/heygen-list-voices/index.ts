import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { listHeyGenVoices } from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("HEYGEN_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "HEYGEN_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const url = new URL(req.url);
    const language = url.searchParams.get("language") || null;
    const gender = url.searchParams.get("gender") || null;

    const result = await listHeyGenVoices(apiKey);

    if (!result.success) {
      return new Response(
        JSON.stringify({ success: false, error: result.error }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let voices = result.voices || [];

    // Filter by language/gender if requested
    if (language) {
      voices = voices.filter(v => v.language?.toLowerCase().includes(language.toLowerCase()));
    }
    if (gender) {
      voices = voices.filter(v => v.gender?.toLowerCase() === gender.toLowerCase());
    }

    return new Response(
      JSON.stringify({ success: true, voices, total: voices.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
