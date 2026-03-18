 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const corsHeaders = {
   'Access-Control-Allow-Origin': '*',
   'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
 };
 
 const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
 const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SALT = 'ai-influencer-os-salt';
 
 async function hashToken(token: string): Promise<string> {
   const encoder = new TextEncoder();
  const data = encoder.encode(token + SALT);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
 serve(async (req) => {
   if (req.method === 'OPTIONS') {
     return new Response(null, { headers: corsHeaders });
   }
 
   try {
     const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
       auth: { autoRefreshToken: false, persistSession: false }
     });
 
     const { sessionToken, brand_client_id, subscription_id, credit_type, amount, reason } = await req.json();
 
     // Validate required fields
     if (!sessionToken || !brand_client_id || !credit_type || amount === undefined) {
       return new Response(JSON.stringify({ 
         error: 'Missing required fields: sessionToken, brand_client_id, credit_type, amount' 
       }), {
         status: 400,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     // Validate session token (admin auth)
     const tokenHash = await hashToken(sessionToken);
     const { data: session, error: sessionError } = await supabase
       .from('auth_sessions')
       .select('id, expires_at')
       .eq('session_token_hash', tokenHash)
       .gt('expires_at', new Date().toISOString())
       .maybeSingle();
 
     if (sessionError || !session) {
       console.log('[admin-add-brand-credits] Invalid or expired session');
       return new Response(JSON.stringify({ error: 'Invalid or expired admin session' }), {
         status: 401,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     // Calculate cycle key
     const now = new Date();
     const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
 
     console.log(`[admin-add-brand-credits] Adding ${amount} ${credit_type} credits to client ${brand_client_id}`);
 
     // Insert credit record
     const { error: insertError } = await supabase
       .from('brand_credits_ledger')
       .insert({
         brand_client_id,
         subscription_id: subscription_id || null,
         cycle_key: cycleKey,
         credit_type,
         delta: amount,
         reason: reason || 'admin_grant',
       });
 
     if (insertError) {
       console.error('[admin-add-brand-credits] Insert error:', insertError);
       return new Response(JSON.stringify({ error: insertError.message }), {
         status: 500,
         headers: { ...corsHeaders, 'Content-Type': 'application/json' }
       });
     }
 
     // Log the action
     await supabase.from('activity_logs').insert({
       event_type: 'PersonaGenerated',
       message: `Admin added ${amount} ${credit_type} credits to brand client ${brand_client_id}`,
       payload: {
         action: 'admin_add_brand_credits',
         brand_client_id,
         credit_type,
         amount,
         reason: reason || 'admin_grant',
         cycle_key: cycleKey
       }
     });
 
     console.log(`[admin-add-brand-credits] Successfully added credits`);
 
     return new Response(JSON.stringify({
       success: true,
       message: `${amount} ${credit_type} créditos adicionados com sucesso`,
       cycle_key: cycleKey
     }), {
       headers: { ...corsHeaders, 'Content-Type': 'application/json' }
     });
 
   } catch (error) {
     console.error('[admin-add-brand-credits] Error:', error);
     return new Response(JSON.stringify({ 
       error: error instanceof Error ? error.message : 'Unknown error' 
     }), {
       status: 500,
       headers: { ...corsHeaders, 'Content-Type': 'application/json' }
     });
   }
 });