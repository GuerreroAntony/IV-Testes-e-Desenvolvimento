/**
 * HEYGEN UPDATE PROMPT
 * ====================
 * 
 * Atualiza um prompt global.
 * POST /heygen-update-prompt
 * 
 * Body: {
 *   key: string,
 *   value: string
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UpdatePromptBody {
  key: string;
  value: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body: UpdatePromptBody = await req.json();

    if (!body.key) {
      return new Response(
        JSON.stringify({ success: false, error: "key is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!body.value) {
      return new Response(
        JSON.stringify({ success: false, error: "value is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Upsert the prompt
    const { data, error } = await supabase
      .from("heygen_prompts_global")
      .upsert(
        { key: body.key, value: body.value },
        { onConflict: "key" }
      )
      .select()
      .single();

    if (error) {
      return new Response(
        JSON.stringify({ success: false, error: error.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[heygen-update-prompt] Updated prompt ${body.key}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Prompt updated",
        prompt: data,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[heygen-update-prompt] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
