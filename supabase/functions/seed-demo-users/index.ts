import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-demo-seed-secret",
};

interface DemoUserResult {
  email: string;
  created: boolean;
  updated: boolean;
  user_id: string | null;
  error?: string;
}

interface SeedResult {
  success: boolean;
  users: DemoUserResult[];
  demo_campaign_id: string;
  demo_influencer_id: string;
}

// Demo credentials - passwords are intentionally demo-only
const DEMO_USERS = [
  {
    email: "dogeram.demo@influencersvirtuais.com.br",
    password: "demo123",
    role: "advertiser" as const,
    fullName: "Demo Doge RAM",
  },
  {
    email: "platform.demo@influencersvirtuais.com.br", 
    password: "demo123",
    role: "platform" as const,
    fullName: "Demo Plataforma",
  },
];

// Demo data IDs
const DEMO_CAMPAIGN_ID = "b2c3d4e5-f6a7-8901-bcde-f12345678901";
const DEMO_INFLUENCER_ID = "b48f0863-7db4-4163-a93e-5abf1cf56845";

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate secret header for security - MUST be set in Supabase environment
    const seedSecret = req.headers.get("x-demo-seed-secret");
    const expectedSecret = Deno.env.get("DEMO_SEED_SECRET");
    
    if (!expectedSecret) {
      console.error("DEMO_SEED_SECRET environment variable not configured");
      return new Response(
        JSON.stringify({ error: "Server misconfigured. DEMO_SEED_SECRET not set." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (seedSecret !== expectedSecret) {
      console.log("Unauthorized seed attempt - invalid or missing secret");
      return new Response(
        JSON.stringify({ error: "Unauthorized. Provide x-demo-seed-secret header." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase admin client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const results: DemoUserResult[] = [];

    for (const demoUser of DEMO_USERS) {
      console.log(`Processing demo user: ${demoUser.email}`);
      
      let userId: string | null = null;
      let created = false;
      let updated = false;

      try {
        // Check if user already exists
        const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers();
        
        if (listError) {
          console.error(`Error listing users: ${listError.message}`);
          throw listError;
        }

        const existingUser = existingUsers.users.find(u => u.email === demoUser.email);

        if (existingUser) {
          console.log(`User ${demoUser.email} already exists with ID: ${existingUser.id}`);
          userId = existingUser.id;
          
          // Update password to ensure it matches
          const { error: updateError } = await supabase.auth.admin.updateUserById(existingUser.id, {
            password: demoUser.password,
            email_confirm: true,
          });
          
          if (updateError) {
            console.error(`Error updating user password: ${updateError.message}`);
          } else {
            updated = true;
            console.log(`Updated password for ${demoUser.email}`);
          }
        } else {
          // Create new user
          console.log(`Creating new user: ${demoUser.email}`);
          const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
            email: demoUser.email,
            password: demoUser.password,
            email_confirm: true,
            user_metadata: { full_name: demoUser.fullName },
          });

          if (createError) {
            console.error(`Error creating user: ${createError.message}`);
            throw createError;
          }

          userId = newUser.user.id;
          created = true;
          console.log(`Created user ${demoUser.email} with ID: ${userId}`);
        }

        // Ensure profile exists
        if (userId) {
          const { error: profileError } = await supabase
            .from("profiles")
            .upsert({
              id: userId,
              full_name: demoUser.fullName,
              email: demoUser.email,
            }, { onConflict: "id" });

          if (profileError) {
            console.error(`Error upserting profile: ${profileError.message}`);
          } else {
            console.log(`Profile ensured for ${demoUser.email}`);
          }

          // Ensure role exists
          const { error: roleError } = await supabase
            .from("user_roles")
            .upsert({
              user_id: userId,
              role: demoUser.role,
            }, { onConflict: "user_id,role" });

          if (roleError) {
            console.error(`Error upserting role: ${roleError.message}`);
          } else {
            console.log(`Role '${demoUser.role}' ensured for ${demoUser.email}`);
          }

          // For advertiser, also link to the demo brand
          if (demoUser.role === "advertiser") {
            const DEMO_BRAND_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
            
            const { error: brandUserError } = await supabase
              .from("brand_users")
              .upsert({
                user_id: userId,
                brand_id: DEMO_BRAND_ID,
                can_view_active: true,
                can_view_ended: true,
              }, { onConflict: "user_id,brand_id" });

            if (brandUserError) {
              console.error(`Error linking to brand: ${brandUserError.message}`);
            } else {
              console.log(`Linked ${demoUser.email} to Doge RAM brand`);
            }

            // Update campaign with advertiser_id
            const { error: campaignError } = await supabase
              .from("campaigns")
              .update({ b2c_user_id: userId })
              .eq("id", DEMO_CAMPAIGN_ID);

            if (campaignError) {
              console.error(`Error updating campaign advertiser: ${campaignError.message}`);
            } else {
              console.log(`Updated campaign advertiser_id to ${userId}`);
            }
          }
        }

        results.push({
          email: demoUser.email,
          created,
          updated,
          user_id: userId,
        });

      } catch (error) {
        console.error(`Error processing ${demoUser.email}:`, error);
        results.push({
          email: demoUser.email,
          created: false,
          updated: false,
          user_id: null,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const response: SeedResult = {
      success: results.every(r => r.user_id !== null),
      users: results,
      demo_campaign_id: DEMO_CAMPAIGN_ID,
      demo_influencer_id: DEMO_INFLUENCER_ID,
    };

    console.log("Seed complete:", JSON.stringify(response, null, 2));

    return new Response(
      JSON.stringify(response, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Seed error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});