import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Session token hashing — SHA-256 with fixed salt (tokens are already random)
async function hashSessionToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateSessionToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const body = await req.json();
    const { action, sessionToken, email, password, newPassword } = body;
    const clientIp = req.headers.get('x-forwarded-for') || 'unknown';
    const userAgent = req.headers.get('user-agent') || 'unknown';

    // ========== CHECK IF GATE IS ENABLED ==========
    if (action === 'check-enabled') {
      const { data: accessControl } = await supabase
        .from('access_control')
        .select('is_enabled')
        .limit(1)
        .maybeSingle();
      return new Response(
        JSON.stringify({ enabled: accessControl?.is_enabled ?? true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ========== LOGIN (Individual Supabase Auth) ==========
    if (action === 'login') {
      if (!email || !password) {
        return new Response(
          JSON.stringify({ error: 'Email and password required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Rate limiting
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { count: recentAttempts } = await supabase
        .from('activity_logs')
        .select('*', { count: 'exact', head: true })
        .eq('event_type', 'LoginAttempt')
        .gte('created_at', tenMinutesAgo)
        .ilike('message', `%${clientIp.slice(0, 20)}%`);

      if (recentAttempts && recentAttempts >= 10) {
        return new Response(
          JSON.stringify({ success: false, error: 'Too many attempts. Try again later.' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Authenticate via Supabase Auth REST API (signInWithPassword)
      const authRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': serviceRoleKey,
        },
        body: JSON.stringify({ email, password }),
      });

      const authData = await authRes.json();
      const isValid = authRes.ok && authData?.user;

      // Log attempt
      await supabase.from('activity_logs').insert({
        event_type: 'LoginAttempt',
        message: `Login attempt from ${email} (${clientIp.slice(0, 20)}): ${isValid ? 'success' : 'failed'}`,
        payload: { success: isValid, ip: clientIp.slice(0, 50), email }
      });

      if (!isValid) {
        const errorMsg = authData?.error_description || authData?.msg || 'Email ou senha inválidos';
        return new Response(
          JSON.stringify({ success: false, error: errorMsg }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if user has admin or sales role in admin_user_roles
      const { data: roleRow } = await supabase
        .from('admin_user_roles')
        .select('role')
        .eq('user_email', email)
        .maybeSingle();

      if (!roleRow) {
        return new Response(
          JSON.stringify({ success: false, error: 'Acesso negado. Você não tem permissão para acessar o painel administrativo.' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const adminRole = roleRow.role; // 'admin' or 'sales'

      // Create admin session token (for edge function auth)
      const token = generateSessionToken();
      const tokenHash = await hashSessionToken(token);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await supabase.from('auth_sessions').insert({
        session_token_hash: tokenHash,
        expires_at: expiresAt.toISOString(),
        ip_hint: clientIp.slice(0, 50),
        user_agent_hint: userAgent.slice(0, 200),
        user_email: email
      });

      console.log('Login successful via Supabase Auth, session created, role:', adminRole);

      return new Response(
        JSON.stringify({ success: true, sessionToken: token, expiresAt: expiresAt.toISOString(), role: adminRole }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ========== VALIDATE SESSION ==========
    if (action === 'validate') {
      if (!sessionToken) {
        return new Response(JSON.stringify({ valid: false }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const tokenHash = await hashSessionToken(sessionToken);
      const { data: session } = await supabase
        .from('auth_sessions')
        .select('*')
        .eq('session_token_hash', tokenHash)
        .gte('expires_at', new Date().toISOString())
        .maybeSingle();

      if (!session) {
        return new Response(JSON.stringify({ valid: false }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      await supabase.from('auth_sessions').update({ last_seen_at: new Date().toISOString() }).eq('id', session.id);

      // Lookup admin role
      const { data: roleRow2 } = await supabase
        .from('admin_user_roles')
        .select('role')
        .eq('user_email', (session as any).user_email || '')
        .maybeSingle();
      const sessionRole = roleRow2?.role || 'admin';

      return new Response(JSON.stringify({ valid: true, role: sessionRole }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ========== LOGOUT ==========
    if (action === 'logout') {
      if (sessionToken) {
        const tokenHash = await hashSessionToken(sessionToken);
        await supabase.from('auth_sessions').delete().eq('session_token_hash', tokenHash);
      }
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ========== UPDATE PASSWORD ==========
    if (action === 'update-password') {
      if (!sessionToken) {
        return new Response(JSON.stringify({ error: 'Not authenticated' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const tokenHash = await hashSessionToken(sessionToken);
      const { data: session } = await supabase
        .from('auth_sessions')
        .select('*')
        .eq('session_token_hash', tokenHash)
        .gte('expires_at', new Date().toISOString())
        .maybeSingle();

      if (!session) {
        return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      if (!newPassword || newPassword.length < 6) {
        return new Response(JSON.stringify({ error: 'Password must be at least 6 characters' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Find the user by email and update their Supabase Auth password
      const userEmail = (session as any).user_email;
      if (!userEmail) {
        return new Response(JSON.stringify({ error: 'No email associated with session' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Find user ID by email
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', userEmail)
        .maybeSingle();

      if (!profile) {
        return new Response(JSON.stringify({ error: 'User not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Update password via Supabase Auth Admin REST API
      const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${profile.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${serviceRoleKey}`,
          'apikey': serviceRoleKey,
        },
        body: JSON.stringify({ password: newPassword }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        console.error('Password update failed:', errBody);
        return new Response(JSON.stringify({ error: 'Failed to update password' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      console.log('Password updated successfully for', userEmail);

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Auth gate error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
