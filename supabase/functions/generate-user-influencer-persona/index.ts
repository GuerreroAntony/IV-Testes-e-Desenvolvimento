import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

const VALID_NICHES = [
  "Food", "Fitness", "Parenthood", "Fashion", "Lifestyle", 
  "Beauty", "Travel", "Tech", "Education", "Business", 
  "Finance", "Gaming", "Humor", "Wellness", "Pets", "Religion", "DIY"
];

const NICHE_LABELS: Record<string, string> = {
  Food: "Food & Gastronomia",
  Fitness: "Fitness & Saúde",
  Parenthood: "Parenthood / Família",
  Fashion: "Moda (Fashion)",
  Lifestyle: "Lifestyle",
  Beauty: "Beleza & Skincare",
  Travel: "Viagem (Travel)",
  Tech: "Tecnologia & Gadgets",
  Education: "Educação & Conhecimento",
  Business: "Empreendedorismo & Negócios",
  Finance: "Finanças Pessoais & Investimentos",
  Gaming: "Games & Streaming",
  Humor: "Humor & Entretenimento",
  Wellness: "Coaching & Desenvolvimento Pessoal",
  Pets: "Pets & Animais",
  Religion: "Religião & Fé",
  DIY: "DIY & Reparos",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { niche, name, gender, description } = await req.json();

    if (!niche || !VALID_NICHES.includes(niche)) {
      return new Response(
        JSON.stringify({ error: "Valid niche is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const nicheLabel = NICHE_LABELS[niche] || niche;
    const providedName = name || null;
    const genderLabel = gender === "female" ? "feminino" : gender === "male" ? "masculino" : null;

    const systemPrompt = `Você é um especialista em criar personas de influenciadores virtuais para redes sociais brasileiras.

${providedName ? `O nome do influenciador já foi definido pelo usuário: "${providedName}". Use EXATAMENTE este nome.` : "Crie um nome brasileiro criativo e memorável."}

${genderLabel ? `O gênero do influenciador é ${genderLabel}. Todos os textos e descrições devem usar a concordância de gênero apropriada.` : ""}

Crie uma persona COMPLETA e REALISTA para um influenciador virtual do nicho "${nicheLabel}".

${description ? `Contexto adicional do usuário: "${description}"` : "Crie uma persona única e autêntica que ressoe com o público brasileiro."}

A persona deve ser DETALHADA e incluir:
1. Idade específica (entre 22-38 anos)
2. Cidade/região do Brasil onde "mora"
3. História de fundo (como chegou nesse nicho, motivações)
4. Traços de personalidade marcantes (3-5 características)
5. Estilo de comunicação específico
6. Público-alvo detalhado (idade, interesses, dores)
7. Diferencial único que destaca esse influenciador
8. Hobbies e interesses fora do nicho principal
9. Valores e causas que defende

Responda com um JSON válido contendo:

{
  "name": "${providedName || 'Nome Completo'}",
  "handle": "handle_criativo_baseado_no_nome",
  "niche": "${niche}",
  "description": "Bio completa de 3-5 frases em português descrevendo quem é essa pessoa, sua história, personalidade, estilo de vida e o que a torna única. Mínimo 300 caracteres. Deve soar como uma pessoa real com sonhos, desafios e uma jornada autêntica.",
  "tone": "Descrição detalhada do tom de voz: como fala, expressões que usa, nível de formalidade, tipo de humor, como interage com seguidores",
  "mainTopics": "5-7 temas específicos que aborda, separados por vírgula",
  "contentLimits": "Temas que evita e por que, alinhados com seus valores",
  "dontList": "Lista clara de 5-8 itens do que NÃO deve fazer, falar ou postar. Ex: não falar de política, não prometer resultados milagrosos, não usar linguagem agressiva, etc. Deve proteger a reputação e ser coerente com o nicho e valores.",
  "personality": "Lista de 4-5 traços de personalidade marcantes",
  "targetAudience": "Descrição detalhada do público-alvo: faixa etária, estilo de vida, interesses, dores que busca resolver",
  "uniqueDifferential": "O que torna esse influenciador único e diferente dos outros do mesmo nicho",
  "backstory": "História de fundo resumida: de onde veio, como começou, qual sua motivação"
}

IMPORTANTE:
- ${providedName ? `Use EXATAMENTE o nome "${providedName}" no campo name` : "Crie um nome brasileiro criativo"}
- O handle deve ser baseado no nome fornecido
- A description deve ter NO MÍNIMO 300 caracteres
- Seja específico, não genérico
- Crie uma pessoa que pareça REAL, com falhas e qualidades
- Use português brasileiro natural e contemporâneo
- O tom deve refletir a personalidade criada

Responda APENAS com o JSON, sem markdown ou explicações.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: description || `Crie uma persona única, autêntica e detalhada para ${providedName || "um influenciador virtual"} de ${nicheLabel}. Seja criativo e específico.` },
        ],
        max_tokens: 2048,
        temperature: 0.85,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: "Failed to generate persona" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return new Response(
        JSON.stringify({ error: "No response from AI" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Clean and parse the JSON response
    let personaData;
    try {
      const cleanedContent = content
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      personaData = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      return new Response(
        JSON.stringify({ error: "Invalid AI response format" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Ensure niche and name are preserved from input
    personaData.niche = niche;
    if (providedName) {
      personaData.name = providedName;
    }

    // Clean up handle - base it on the name
    if (personaData.handle) {
      personaData.handle = personaData.handle
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 30);
    } else if (providedName) {
      // Generate handle from provided name
      personaData.handle = providedName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 30);
    }

    // Ensure description is comprehensive - combine fields if needed
    if (personaData.description && personaData.description.length < 300) {
      const enrichedDescription = [
        personaData.description,
        personaData.backstory ? `${personaData.backstory}` : "",
        personaData.uniqueDifferential ? `O que me diferencia: ${personaData.uniqueDifferential}` : "",
      ].filter(Boolean).join(" ");
      
      personaData.description = enrichedDescription;
    }

    console.log("Generated persona:", JSON.stringify(personaData, null, 2));

    return new Response(
      JSON.stringify(personaData),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-user-influencer-persona:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
