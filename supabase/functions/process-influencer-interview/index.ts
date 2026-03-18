import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const INTERVIEW_QUESTIONS = [
  // SEÇÃO 1 — IDENTIDADE
  "Em que cidade e país você mora hoje?",
  "Qual é sua profissão ou atividade principal?",
  "Como você descreveria sua personalidade em três palavras?",
  "Quais são os valores mais importantes da sua vida?",
  "Você possui alguma religião ou espiritualidade?",
  // SEÇÃO 2 — ESTILO DE VIDA
  "Como é seu estilo de roupa no dia a dia?",
  "Quais marcas você gosta ou costuma usar?",
  "Você pratica algum esporte ou atividade física?",
  "Quais são seus hobbies ou interesses pessoais?",
  "Como costuma passar seu tempo livre?",
  // SEÇÃO 3 — ROTINA
  "Como normalmente é sua rotina de segunda a sexta?",
  "O que você costuma fazer aos sábados?",
  "O que costuma fazer aos domingos?",
  "Existe algum hábito que você sempre mantém na semana?",
  "Existe algum tipo de post que você sempre gosta de fazer (ex: TBT)?",
  // SEÇÃO 4 — RELACIONAMENTOS
  "Você é casado(a) ou tem parceiro(a)?",
  "Você tem filhos?",
  "Quem são as pessoas mais presentes na sua vida?",
  "Você costuma aparecer com amigos ou família nos conteúdos?",
  // SEÇÃO 5 — PROFISSÃO E CONTEÚDO
  "Sobre o que você mais gosta de falar ou ensinar?",
  "Quais são seus principais temas de conteúdo?",
  "Que tipo de conteúdo seu público mais gosta?",
  "Existe algum tema que você evita falar?",
  // SEÇÃO 6 — MARCAS E PARCERIAS
  "Você representa ou já representou alguma marca?",
  "Existem produtos que você usa com frequência?",
  "Existe alguma marca que você gostaria de representar?",
  // SEÇÃO 7 — LUGARES E EXPERIÊNCIAS
  "Quais lugares você frequenta com frequência (restaurantes, academia, escritório etc)?",
  "Você costuma viajar ou sair para eventos?",
  // SEÇÃO 8 — PERSONALIDADE DIGITAL
  "Como você gosta de se comunicar com seus seguidores?",
  "Se alguém perguntasse quem você é em uma frase, o que você responderia?",
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencer_id, action, answers, raw_text, merge_mode } = await req.json();

    if (!influencer_id) {
      return new Response(JSON.stringify({ error: "influencer_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Action: get_questions — return the 30 questions
    if (action === "get_questions") {
      return new Response(
        JSON.stringify({ questions: INTERVIEW_QUESTIONS }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Action: process — analyze answers or raw text with AI
    if (action !== "process") {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build the text to analyze
    let interviewText = "";
    if (answers && typeof answers === "object") {
      // Structured answers: { "0": "answer0", "1": "answer1", ... }
      interviewText = INTERVIEW_QUESTIONS.map((q, i) => {
        const answer = answers[String(i)] || answers[i] || "";
        return `Pergunta: ${q}\nResposta: ${answer}`;
      }).join("\n\n");
    } else if (raw_text) {
      interviewText = raw_text;
    } else {
      return new Response(JSON.stringify({ error: "answers or raw_text required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If merge mode, include existing persona context in the AI prompt
    let existingPersonaContext = "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (merge_mode === "merge") {
      const { data: existingPersona } = await supabase
        .from("influencer_persona_expanded")
        .select("*")
        .eq("influencer_id", influencer_id)
        .maybeSingle();

      if (existingPersona) {
        const sections = ["identidade", "estilo_de_vida", "rotina_semanal", "relacoes",
          "contexto_profissional", "marcas_e_parcerias", "lugares_frequentes",
          "topicos_de_conteudo", "regras_de_decisao"];
        const existingData: Record<string, unknown> = {};
        for (const s of sections) {
          if (existingPersona[s]) existingData[s] = existingPersona[s];
        }
        existingPersonaContext = `\n\nPERSONA EXISTENTE (manter e enriquecer — NÃO remover dados existentes, apenas adicionar ou complementar):\n${JSON.stringify(existingData, null, 2)}`;
      }
    }

    // Call AI to extract structured persona
    const systemPrompt = `Você é um especialista em construir perfis detalhados de influenciadores digitais.
Analise o texto da entrevista abaixo e extraia as informações para preencher a persona expandida.
${merge_mode === "merge" ? "\nIMPORTANTE: Você recebeu a persona existente. COMBINE os dados existentes com as novas informações. NÃO remova dados que já existem — apenas adicione, complemente ou atualize com informações novas. Se um array já tem itens, adicione os novos sem remover os antigos. Se um campo de texto já tem valor e a nova informação é mais completa, use a nova; caso contrário, mantenha o existente." : ""}

Retorne APENAS um JSON válido (sem markdown, sem \`\`\`) com a seguinte estrutura exata:

{
  "identidade": {
    "cidade": "",
    "pais": "",
    "profissao": "",
    "personalidade_palavras": [],
    "valores": [],
    "religiao_espiritualidade": ""
  },
  "estilo_de_vida": {
    "estilo_roupa": "",
    "marcas_preferidas": [],
    "esportes_atividades": [],
    "hobbies": [],
    "tempo_livre": ""
  },
  "rotina_semanal": {
    "segunda_a_sexta": "",
    "sabado": "",
    "domingo": "",
    "habitos_fixos": [],
    "posts_recorrentes": []
  },
  "relacoes": {
    "estado_civil": "",
    "filhos": "",
    "pessoas_proximas": [],
    "aparece_com_familia": false
  },
  "contexto_profissional": {
    "temas_principais": [],
    "especialidades": [],
    "conteudo_preferido_publico": [],
    "temas_evitados": []
  },
  "marcas_e_parcerias": {
    "marcas_representadas": [],
    "produtos_frequentes": [],
    "marcas_desejadas": []
  },
  "lugares_frequentes": {
    "locais": []
  },
  "topicos_de_conteudo": {
    "temas": [],
    "formatos_preferidos": []
  },
  "regras_de_decisao": {
    "estilo_comunicacao": "",
    "frase_identidade": ""
  }
}

Preencha todos os campos com base nas respostas. Se uma informação não foi fornecida, deixe string vazia ou array vazio.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: interviewText + existingPersonaContext },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errText);
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, tente novamente em alguns segundos." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI processing failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const aiContent = aiData.choices?.[0]?.message?.content || "";

    // Parse JSON from AI response
    let personaData: Record<string, unknown>;
    try {
      // Remove markdown code blocks if present
      const cleaned = aiContent.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
      personaData = JSON.parse(cleaned);
    } catch (e) {
      console.error("Failed to parse AI JSON:", aiContent);
      return new Response(JSON.stringify({ error: "Failed to parse AI response", raw: aiContent }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Save to database (supabase client already created above)

    const upsertData = {
      influencer_id,
      identidade: personaData.identidade || {},
      estilo_de_vida: personaData.estilo_de_vida || {},
      rotina_semanal: personaData.rotina_semanal || {},
      relacoes: personaData.relacoes || {},
      contexto_profissional: personaData.contexto_profissional || {},
      marcas_e_parcerias: personaData.marcas_e_parcerias || {},
      lugares_frequentes: personaData.lugares_frequentes || {},
      topicos_de_conteudo: personaData.topicos_de_conteudo || {},
      regras_de_decisao: personaData.regras_de_decisao || {},
      raw_interview_text: interviewText,
      interview_answers: answers || null,
      interview_status: "completed",
      updated_at: new Date().toISOString(),
    };

    // Upsert (insert or update if exists)
    const { data: existing } = await supabase
      .from("influencer_persona_expanded")
      .select("id")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    let dbResult;
    if (existing) {
      dbResult = await supabase
        .from("influencer_persona_expanded")
        .update(upsertData)
        .eq("influencer_id", influencer_id);
    } else {
      dbResult = await supabase
        .from("influencer_persona_expanded")
        .insert(upsertData);
    }

    if (dbResult.error) {
      console.error("DB error:", dbResult.error);
      return new Response(JSON.stringify({ error: "Failed to save persona", detail: dbResult.error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Also initialize agent memory if not exists
    const { data: memoryExists } = await supabase
      .from("influencer_agent_memory")
      .select("id")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    if (!memoryExists) {
      await supabase.from("influencer_agent_memory").insert({
        influencer_id,
        memoria_eventos: [],
      });
    }

    return new Response(
      JSON.stringify({ success: true, persona_expandida: personaData }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("process-influencer-interview error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
