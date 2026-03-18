import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Influencer {
  id: string;
  name: string;
  handle: string;
  language: string | null;
  timezone: string | null;
  status: string;
}

interface InfluencerCredentials {
  influencer_id: string;
  birth_date: string | null;
  birth_date_source: string | null;
  birthday_post_last_year: number | null;
  birthday_timezone: string | null;
}

interface Settings {
  automation_enabled: boolean;
  content_factory_enabled: boolean;
  default_influencer_language: string;
}

// Generate a random birth date for age between minAge and maxAge
function generateRandomBirthDate(minAge: number = 22, maxAge: number = 38): string {
  const today = new Date();
  const currentYear = today.getFullYear();
  
  // Random age within range
  const age = Math.floor(Math.random() * (maxAge - minAge + 1)) + minAge;
  const birthYear = currentYear - age;
  
  // Random month and day
  const month = Math.floor(Math.random() * 12);
  const maxDay = new Date(birthYear, month + 1, 0).getDate();
  const day = Math.floor(Math.random() * maxDay) + 1;
  
  const birthDate = new Date(birthYear, month, day);
  return birthDate.toISOString().split('T')[0];
}

// Check if today is the birthday in the influencer's timezone
function isBirthdayToday(birthDate: string, timezone: string): boolean {
  try {
    // Get current date in the influencer's timezone
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const todayParts = formatter.format(now).split('-');
    const todayMonth = parseInt(todayParts[1]);
    const todayDay = parseInt(todayParts[2]);
    
    // Parse birth date
    const birthParts = birthDate.split('-');
    const birthMonth = parseInt(birthParts[1]);
    const birthDay = parseInt(birthParts[2]);
    
    return todayMonth === birthMonth && todayDay === birthDay;
  } catch (error) {
    console.error(`Error checking birthday for timezone ${timezone}:`, error);
    return false;
  }
}

// Generate birthday content text
function generateBirthdayContent(influencer: Influencer, language: string): {
  topic: string;
  caption: string;
  cta: string;
  hashtags: string;
  media_prompt: string;
} {
  const isPtBr = language.toLowerCase().includes('pt');
  
  if (isPtBr) {
    const gratitudes = [
      "Mais um ano de vida e muito a agradecer! 🎂",
      "Hoje é meu dia! Um ano mais velha e mais grata.",
      "Celebrando mais um ciclo cheio de aprendizados.",
      "Chegou o dia mais especial do ano pra mim!",
    ];
    
    const wishes = [
      "Que esse novo ciclo traga ainda mais realizações e momentos incríveis.",
      "Novos sonhos, novas metas, a mesma determinação de sempre.",
      "Pronta pra viver tudo que esse novo ano reserva.",
      "Um brinde a tudo que está por vir!",
    ];
    
    const ctas = [
      "Me conta nos comentários qual foi seu melhor presente de aniversário!",
      "Deixa seu parabéns aqui 💕",
      "Qual foi a melhor coisa que você fez no seu último aniversário?",
      "Celebrando com vocês! 🎉",
    ];
    
    const gratitude = gratitudes[Math.floor(Math.random() * gratitudes.length)];
    const wish = wishes[Math.floor(Math.random() * wishes.length)];
    const cta = ctas[Math.floor(Math.random() * ctas.length)];
    
    return {
      topic: "Aniversário",
      caption: `${gratitude}\n\n${wish}`,
      cta: cta,
      hashtags: "#aniversario #birthday #gratidao #novociclo",
      media_prompt: `Celebratory lifestyle photo of ${influencer.name}, warm natural lighting, genuine happy smile, subtle birthday elements like a coffee cup with a small cupcake or single balloon, cozy atmosphere, no text overlays, authentic candid moment, clean photorealistic aesthetic`
    };
  } else {
    const gratitudes = [
      "Another year around the sun! 🎂",
      "It's my special day! Feeling grateful for everything.",
      "Celebrating another chapter full of lessons learned.",
      "The most special day of the year is here!",
    ];
    
    const wishes = [
      "May this new chapter bring even more achievements and incredible moments.",
      "New dreams, new goals, same determination as always.",
      "Ready to live everything this new year has in store.",
      "Cheers to everything that's coming!",
    ];
    
    const ctas = [
      "Tell me in the comments - what was your best birthday gift ever?",
      "Drop your birthday wishes below 💕",
      "What's the best thing you did on your last birthday?",
      "Celebrating with you all! 🎉",
    ];
    
    const gratitude = gratitudes[Math.floor(Math.random() * gratitudes.length)];
    const wish = wishes[Math.floor(Math.random() * wishes.length)];
    const cta = ctas[Math.floor(Math.random() * ctas.length)];
    
    return {
      topic: "Birthday",
      caption: `${gratitude}\n\n${wish}`,
      cta: cta,
      hashtags: "#birthday #grateful #newchapter #celebration",
      media_prompt: `Celebratory lifestyle photo of ${influencer.name}, warm natural lighting, genuine happy smile, subtle birthday elements like a coffee cup with a small cupcake or single balloon, cozy atmosphere, no text overlays, authentic candid moment, clean photorealistic aesthetic`
    };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("🎂 Birthday Content Runner starting...");

    // Get settings
    const { data: settings } = await supabase
      .from("settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    const automationEnabled = settings?.automation_enabled ?? true;
    const contentFactoryEnabled = settings?.content_factory_enabled ?? true;
    const defaultLanguage = settings?.default_influencer_language || "pt-BR";

    if (!automationEnabled || !contentFactoryEnabled) {
      console.log("⏸️ Automation or Content Factory is disabled, skipping birthday runner");
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Automation disabled",
          birthdaysProcessed: 0 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all active influencers
    const { data: influencers, error: influencersError } = await supabase
      .from("influencers")
      .select("*")
      .eq("status", "Active");

    if (influencersError) {
      throw new Error(`Failed to fetch influencers: ${influencersError.message}`);
    }

    console.log(`📋 Found ${influencers?.length || 0} active influencers`);

    const currentYear = new Date().getFullYear();
    let birthdaysProcessed = 0;
    let birthDatesGenerated = 0;
    const results: any[] = [];

    for (const influencer of influencers || []) {
      try {
        // Get or create credentials
        let { data: credentials } = await supabase
          .from("influencer_credentials")
          .select("*")
          .eq("influencer_id", influencer.id)
          .maybeSingle();

        // If no credentials exist, create them
        if (!credentials) {
          const newBirthDate = generateRandomBirthDate();
          const { data: newCreds, error: createError } = await supabase
            .from("influencer_credentials")
            .insert({
              influencer_id: influencer.id,
              birth_date: newBirthDate,
              birth_date_source: "auto",
              birthday_timezone: influencer.timezone || "America/Sao_Paulo",
            })
            .select()
            .single();

          if (createError) {
            console.error(`Failed to create credentials for ${influencer.name}:`, createError);
            continue;
          }

          credentials = newCreds;
          birthDatesGenerated++;
          console.log(`🎲 Generated birth_date ${newBirthDate} for ${influencer.name}`);

          // Log activity
          await supabase.from("activity_logs").insert({
            influencer_id: influencer.id,
            event_type: "PersonaGenerated",
            message: `Auto-generated birth date: ${newBirthDate}`,
            payload: { birth_date: newBirthDate, source: "auto" },
          });
        }

        // If birth_date is still empty, generate one
        if (!credentials.birth_date) {
          const newBirthDate = generateRandomBirthDate();
          await supabase
            .from("influencer_credentials")
            .update({
              birth_date: newBirthDate,
              birth_date_source: "auto",
            })
            .eq("influencer_id", influencer.id);

          credentials.birth_date = newBirthDate;
          credentials.birth_date_source = "auto";
          birthDatesGenerated++;
          console.log(`🎲 Updated empty birth_date to ${newBirthDate} for ${influencer.name}`);
        }

        // Get timezone (priority: birthday_timezone > influencer.timezone > default)
        const timezone = credentials.birthday_timezone || influencer.timezone || "America/Sao_Paulo";

        // Check if today is their birthday
        if (!isBirthdayToday(credentials.birth_date, timezone)) {
          continue;
        }

        console.log(`🎉 Today is ${influencer.name}'s birthday!`);

        // Check if we already created birthday content this year
        if (credentials.birthday_post_last_year === currentYear) {
          console.log(`⏭️ Already created birthday content for ${influencer.name} in ${currentYear}`);
          continue;
        }

        // Generate birthday content
        const influencerLanguage = influencer.language || defaultLanguage;
        const content = generateBirthdayContent(influencer, influencerLanguage);

        // Create the birthday content item
        const { data: contentItem, error: contentError } = await supabase
          .from("content_items")
          .insert({
            influencer_id: influencer.id,
            type: "Birthday",
            format_type: "StaticPhoto",
            topic: content.topic,
            caption_v1: content.caption,
            cta: content.cta,
            hashtags: content.hashtags,
            media_prompt: content.media_prompt,
            status: "Draft",
            language: influencerLanguage,
            timezone: timezone,
            includes_creator_face: true,
            visual_status: "None",
            visual_provider: "None",
            needs_approval: true,
            approval_status: "NeedsReview",
          })
          .select()
          .single();

        if (contentError) {
          console.error(`Failed to create birthday content for ${influencer.name}:`, contentError);
          continue;
        }

        // Update birthday_post_last_year
        await supabase
          .from("influencer_credentials")
          .update({ birthday_post_last_year: currentYear })
          .eq("influencer_id", influencer.id);

        // Log activity
        await supabase.from("activity_logs").insert({
          influencer_id: influencer.id,
          event_type: "ContentGenerated",
          message: `Birthday content created for ${currentYear}`,
          payload: {
            content_id: contentItem.id,
            year: currentYear,
            type: "Birthday",
          },
        });

        birthdaysProcessed++;
        results.push({
          influencer: influencer.name,
          contentId: contentItem.id,
          status: "created",
        });

        console.log(`✅ Created birthday content for ${influencer.name} (${contentItem.id})`);

      } catch (error) {
        console.error(`Error processing influencer ${influencer.name}:`, error);
      }
    }

    console.log(`🎂 Birthday Runner complete: ${birthdaysProcessed} birthdays processed, ${birthDatesGenerated} birth dates auto-generated`);

    return new Response(
      JSON.stringify({
        success: true,
        birthdaysProcessed,
        birthDatesGenerated,
        results,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Birthday Content Runner error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
