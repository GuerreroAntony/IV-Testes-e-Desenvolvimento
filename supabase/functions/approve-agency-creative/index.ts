import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Verify caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get brand client
    const { data: brandClient } = await supabase
      .from("brand_clients")
      .select("id, name, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!brandClient) {
      return new Response(
        JSON.stringify({ error: "Not a brand client" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (brandClient.status === "suspended") {
      return new Response(
        JSON.stringify({ error: "Conta suspensa" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { asset_id } = await req.json();
    if (!asset_id) {
      return new Response(
        JSON.stringify({ error: "asset_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify asset ownership and status
    const { data: asset, error: assetError } = await supabase
      .from("creative_assets")
      .select("*")
      .eq("id", asset_id)
      .eq("brand_client_id", brandClient.id)
      .maybeSingle();

    if (assetError || !asset) {
      return new Response(
        JSON.stringify({ error: "Asset not found or not owned by you" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (asset.status === "approved") {
      return new Response(
        JSON.stringify({ error: "Asset already approved" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check credits
    const now = new Date();
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const creditType = "internal_asset";

    const { data: balanceRaw } = await supabase.rpc("get_brand_credit_balance", {
      _brand_client_id: brandClient.id,
      _credit_type: creditType,
      _cycle_key: cycleKey,
    });
    const balance = balanceRaw ?? 0;

    if (balance <= 0) {
      return new Response(
        JSON.stringify({
          error: "INSUFFICIENT_CREDITS",
          message: "Sem créditos disponíveis para aprovar.",
          balance,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update asset status
    const { error: updateError } = await supabase
      .from("creative_assets")
      .update({
        status: "approved",
        approved_at: now.toISOString(),
      })
      .eq("id", asset_id);

    if (updateError) {
      console.error("Asset update error:", updateError);
      throw new Error(`Update failed: ${updateError.message}`);
    }

    // Consume 1 credit
    const { data: sub } = await supabase
      .from("brand_subscriptions")
      .select("id")
      .eq("brand_client_id", brandClient.id)
      .maybeSingle();

    const { error: ledgerError } = await supabase.from("brand_credits_ledger").insert({
      brand_client_id: brandClient.id,
      subscription_id: sub?.id || null,
      credit_type: creditType,
      delta: -1,
      cycle_key: cycleKey,
      reason: `Criativo Agência aprovado: ${asset.title || asset_id}`,
      ref_table: "creative_assets",
      ref_id: asset_id,
    });

    if (ledgerError) {
      console.error("Ledger error:", ledgerError);
    }

    console.log(`[approve-agency-creative] Asset ${asset_id} approved, credit consumed`);

    return new Response(
      JSON.stringify({
        success: true,
        asset_id,
        credits_remaining: balance - 1,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("approve-agency-creative error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
