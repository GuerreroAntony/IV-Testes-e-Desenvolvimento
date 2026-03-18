/**
 * HEYGEN TEST CONNECTION
 * ======================
 * 
 * Testa a conexão com a API do HeyGen.
 * GET /heygen-test-connection
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { testConnection, listAvatars } from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("HEYGEN_API_KEY");
    
    if (!apiKey) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "HEYGEN_API_KEY not configured",
          configured: false,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("[heygen-test-connection] Testing connection...");
    
    const result = await testConnection(apiKey);
    
    if (result.success) {
      // Get avatar count for additional info
      const avatarsResult = await listAvatars(apiKey);
      const avatarCount = avatarsResult.avatars?.length || 0;

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Connection successful",
          configured: true,
          avatarCount,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: result.error,
          configured: true,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error) {
    console.error("[heygen-test-connection] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error",
        configured: true,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
