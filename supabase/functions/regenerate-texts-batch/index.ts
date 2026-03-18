import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId } = await req.json();
    
    if (!influencerId) {
      return new Response(JSON.stringify({ error: "influencerId required" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get influencer and persona
    const { data: influencer } = await supabase
      .from("influencers")
      .select("name, niche, language")
      .eq("id", influencerId)
      .single();

    const { data: persona } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .single();

    if (!influencer || !persona) {
      return new Response(JSON.stringify({ error: "Influencer or persona not found" }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get all content items with visuals
    const { data: contentItems } = await supabase
      .from("content_items")
      .select("id, type, format, topic, caption_v1")
      .eq("influencer_id", influencerId)
      .not("visual_asset_url", "is", null)
      .order("created_at", { ascending: false });

    if (!contentItems || contentItems.length === 0) {
      return new Response(JSON.stringify({ error: "No content items found" }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Found ${contentItems.length} content items to regenerate texts for`);

    // Parse persona fields
    let doListText = "";
    if (persona.do_list) {
      doListText = typeof persona.do_list === 'string' ? persona.do_list : persona.do_list.join("\n- ");
    }

    let dontListText = "";
    if (persona.dont_list) {
      dontListText = typeof persona.dont_list === 'string' ? persona.dont_list : persona.dont_list.join("\n- ");
    }

    const results: any[] = [];

    for (const item of contentItems) {
      console.log(`Processing ${item.id}: ${item.topic}`);

      try {
        const isStory = item.type === "Story";
        
        const systemPrompt = `Você é a Angélica, uma conselheira digital focada em espiritualidade leve e psicologia aplicada.
Sua voz é acolhedora, profunda e estável. Você fala sempre no presente, para uma pessoa de cada vez.

PERSONA:
Bio: ${persona.bio}
Voz: ${persona.voice_style}

O QUE FAZER (OBRIGATÓRIO):
${doListText}

O QUE NÃO FAZER:
${dontListText}

TÓPICOS PROIBIDOS:
${persona.forbidden_topics || 'Evitar julgamentos, promessas mágicas, linguagem técnica'}

RESPONDA APENAS EM JSON VÁLIDO, SEM MARKDOWN.`;

        let userPrompt = "";
        
        if (isStory) {
          userPrompt = `Reescreva o texto deste Story de forma acolhedora e profunda.
REGRA: Story é UMA ÚNICA TELA - máximo 120 caracteres.

TÓPICO ORIGINAL: ${item.topic}

Gere JSON:
{
  "caption_v1": "Frase única e impactante (máx 120 chars)",
  "cta": "CTA curto e humano"
}`;
        } else {
          userPrompt = `Reescreva o texto deste FeedPost de forma PROFUNDA e ELABORADA.

TÓPICO ORIGINAL: ${item.topic}

INSTRUÇÃO ESPECIAL - TEXTO ELABORADO:
- O texto deve ter NO MÍNIMO 600 caracteres
- Desenvolva o tema com cuidado, criando parágrafos que fluem naturalmente
- Use quebras de linha para separar pensamentos
- Convide à reflexão e ao diálogo
- NÃO seja superficial ou genérico
- Escreva como se estivesse conversando intimamente com alguém
- Termine com um convite sutil para continuar a conversa

Gere JSON:
{
  "hook_a": "Gancho curto (máx 12 palavras)",
  "caption_v1": "Texto elaborado e profundo (MÍNIMO 600 chars) - desenvolva o tema com parágrafos, use quebras de linha",
  "hashtags": "#hashtag1 #hashtag2 (máx 8)",
  "cta": "CTA humano e leve, convidando ao diálogo"
}`;
        }

        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ],
            temperature: 0.8,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`AI error for ${item.id}:`, errorText);
          results.push({ id: item.id, status: "error", error: errorText });
          continue;
        }

        const data = await response.json();
        let content = data.choices?.[0]?.message?.content || "";
        
        // Clean JSON
        content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        
        let parsed;
        try {
          parsed = JSON.parse(content);
        } catch (e) {
          console.error(`JSON parse error for ${item.id}:`, content);
          results.push({ id: item.id, status: "error", error: "JSON parse failed" });
          continue;
        }

        // Update content item - only text fields, preserve visual
        const updateData: any = {
          caption_v1: parsed.caption_v1 || item.caption_v1,
          caption_v2: parsed.caption_v1 || item.caption_v1, // Copy to v2/v3 as well
          caption_v3: parsed.caption_v1 || item.caption_v1,
        };

        if (parsed.hook_a) updateData.hook_a = parsed.hook_a;
        if (parsed.cta) updateData.cta = parsed.cta;
        if (parsed.hashtags) updateData.hashtags = parsed.hashtags;

        const { error: updateError } = await supabase
          .from("content_items")
          .update(updateData)
          .eq("id", item.id);

        if (updateError) {
          console.error(`Update error for ${item.id}:`, updateError);
          results.push({ id: item.id, status: "error", error: updateError.message });
        } else {
          console.log(`Updated ${item.id} successfully. New caption length: ${parsed.caption_v1?.length || 0}`);
          results.push({ 
            id: item.id, 
            status: "success", 
            captionLength: parsed.caption_v1?.length || 0,
            preview: parsed.caption_v1?.substring(0, 100) + "..."
          });
        }

        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (itemError) {
        console.error(`Error processing ${item.id}:`, itemError);
        results.push({ id: item.id, status: "error", error: String(itemError) });
      }
    }

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ContentGenerated",
      message: `Batch text regeneration: ${results.filter(r => r.status === 'success').length}/${contentItems.length} updated`,
      payload: { results },
    });

    return new Response(JSON.stringify({ 
      success: true, 
      processed: contentItems.length,
      results 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error("Batch regeneration error:", error);
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
