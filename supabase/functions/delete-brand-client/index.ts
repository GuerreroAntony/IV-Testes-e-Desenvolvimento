 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const corsHeaders = {
   'Access-Control-Allow-Origin': '*',
   'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
 };
 
 const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
 const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
 
 async function hashPassword(password: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(password + "ai-influencer-os-salt");
   const hashBuffer = await crypto.subtle.digest("SHA-256", data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
 }
 
 async function requireAdminSession(supabase: any, sessionToken?: string) {
   if (!sessionToken) return { ok: false as const, status: 401, error: "Not authenticated" };
 
   const tokenHash = await hashPassword(sessionToken);
   const { data: session } = await supabase
     .from("auth_sessions")
     .select("id, expires_at")
     .eq("session_token_hash", tokenHash)
     .gte("expires_at", new Date().toISOString())
     .maybeSingle();
 
   if (!session) return { ok: false as const, status: 401, error: "Invalid session" };
 
   await supabase
     .from("auth_sessions")
     .update({ last_seen_at: new Date().toISOString() })
     .eq("id", session.id);
 
   return { ok: true as const };
 }
 
 Deno.serve(async (req) => {
   if (req.method === 'OPTIONS') {
     return new Response(null, { headers: corsHeaders });
   }
 
   try {
     const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
       auth: { autoRefreshToken: false, persistSession: false }
     });
 
     const body = await req.json();
     const { sessionToken, brand_client_id, confirmationName } = body;
 
     // Validate admin session
     const auth = await requireAdminSession(supabase, sessionToken);
     if (!auth.ok) {
       return new Response(JSON.stringify({ error: auth.error }), {
         status: auth.status,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     if (!brand_client_id) {
       return new Response(JSON.stringify({ error: 'brand_client_id is required' }), {
         status: 400,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     // Get client data first
     const { data: client, error: fetchError } = await supabase
       .from("brand_clients")
       .select("id, name, user_id")
       .eq("id", brand_client_id)
       .single();
 
     if (fetchError || !client) {
       console.error("[delete-brand-client] Client not found:", fetchError);
       return new Response(JSON.stringify({ error: 'Client not found' }), {
         status: 404,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     // Validate confirmation name matches
      if (!confirmationName || confirmationName.trim().toLowerCase() !== client.name.trim().toLowerCase()) {
       return new Response(JSON.stringify({ error: 'Confirmation name does not match' }), {
         status: 400,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     console.log(`[delete-brand-client] Starting deletion for: ${client.name} (${brand_client_id})`);
 
     const clientInfo = {
       name: client.name,
       deleted_at: new Date().toISOString(),
     };
 
     // Step 1: Delete campaign_assets linked to this client
     await supabase
       .from("campaign_assets")
       .delete()
       .eq("brand_client_id", brand_client_id);
     console.log("[delete-brand-client] Campaign assets deleted");
 
     // Step 2: Delete brand_credits_ledger
     await supabase
       .from("brand_credits_ledger")
       .delete()
       .eq("brand_client_id", brand_client_id);
     console.log("[delete-brand-client] Credits ledger deleted");
 
     // Step 3: Delete brand_subscriptions
     await supabase
       .from("brand_subscriptions")
       .delete()
       .eq("brand_client_id", brand_client_id);
     console.log("[delete-brand-client] Subscriptions deleted");
 
     // Step 4: Unlink influencers (set brand_client_id to null)
     await supabase
       .from("influencers")
       .update({ brand_client_id: null })
       .eq("brand_client_id", brand_client_id);
     console.log("[delete-brand-client] Influencers unlinked");
 
     // Step 5: Delete campaigns owned by this brand client
     await supabase
       .from("campaigns")
       .delete()
       .eq("owner_brand_client_id", brand_client_id);
     console.log("[delete-brand-client] Campaigns deleted");
 
     // Step 6: Delete the user in Supabase Auth if exists
     if (client.user_id) {
       const { error: authDeleteError } = await supabase.auth.admin.deleteUser(client.user_id);
       if (authDeleteError) {
         console.error("[delete-brand-client] Error deleting auth user:", authDeleteError);
       } else {
         console.log("[delete-brand-client] Auth user deleted");
       }
 
       // Also delete user_roles entry
       await supabase
         .from("user_roles")
         .delete()
         .eq("user_id", client.user_id);
     }
 
     // Step 7: Delete the brand_client record
     const { error: deleteError } = await supabase
       .from("brand_clients")
       .delete()
       .eq("id", brand_client_id);
 
     if (deleteError) {
       throw deleteError;
     }
     console.log("[delete-brand-client] Brand client record deleted");
 
     // Log the deletion
     await supabase.from("activity_logs").insert({
       influencer_id: null,
       event_type: "Error",
       message: `Brand client permanently deleted: ${clientInfo.name}`,
       payload: {
         action: "brand_client_deleted",
         ...clientInfo,
       },
     });
 
     console.log(`[delete-brand-client] Completed deletion of ${clientInfo.name}`);
 
     return new Response(JSON.stringify({
       success: true,
       action: "deleted",
       client: clientInfo.name,
     }), {
       headers: { ...corsHeaders, 'Content-Type': 'application/json' }
     });
 
   } catch (error) {
     console.error('[delete-brand-client] Error:', error);
     return new Response(JSON.stringify({
       error: error instanceof Error ? error.message : 'Unknown error'
     }), {
       status: 500,
       headers: { ...corsHeaders, 'Content-Type': 'application/json' }
     });
   }
 });