import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Upload, MapPin, Briefcase, Heart, Calendar, Users, ShoppingBag, Building, MessageCircle, Sparkles, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ImportLifeModal } from "./ImportLifeModal";
import { InfluencerAssetsSection } from "./InfluencerAssetsSection";

import { AgentObservabilityPanel } from "./AgentObservabilityPanel";

interface PersonaExpandedTabProps {
  influencerId: string;
  influencerName: string;
}

export function PersonaExpandedTab({ influencerId, influencerName }: PersonaExpandedTabProps) {
  const [importOpen, setImportOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: persona, isLoading } = useQuery({
    queryKey: ["persona-expanded", influencerId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("influencer_persona_expanded")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const handleComplete = () => {
    queryClient.invalidateQueries({ queryKey: ["persona-expanded", influencerId] });
  };

  if (isLoading) {
    return <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
  }

  const hasData = persona && persona.interview_status === "completed";

  return (
    <div className="space-y-6">
      {/* Import Button */}
      <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
        <CardContent className="flex items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <Brain className="h-6 w-6 text-primary" />
            <div>
              <p className="font-semibold">
                {hasData ? "Persona Expandida Ativa" : "Importar Vida do Influencer"}
              </p>
              <p className="text-sm text-muted-foreground">
                {hasData
                  ? "Clique para atualizar com nova entrevista"
                  : "Preencha a entrevista para ativar a inteligência do agente"}
              </p>
            </div>
          </div>
          <Button onClick={() => setImportOpen(true)} variant={hasData ? "outline" : "default"} className="gap-2">
            <Upload className="h-4 w-4" />
            {hasData ? "Atualizar" : "Importar Vida"}
          </Button>
        </CardContent>
      </Card>

      {hasData && (
        <>
          {/* Persona Cards Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            <PersonaCard
              icon={<MapPin className="h-4 w-4" />}
              title="Identidade"
              data={persona.identidade}
              fields={[
                { key: "cidade", label: "Cidade" },
                { key: "pais", label: "País" },
                { key: "profissao", label: "Profissão" },
                { key: "personalidade_palavras", label: "Personalidade", isList: true },
                { key: "valores", label: "Valores", isList: true },
                { key: "religiao_espiritualidade", label: "Religião/Espiritualidade" },
              ]}
            />

            <PersonaCard
              icon={<Sparkles className="h-4 w-4" />}
              title="Estilo de Vida"
              data={persona.estilo_de_vida}
              fields={[
                { key: "estilo_roupa", label: "Estilo" },
                { key: "marcas_preferidas", label: "Marcas", isList: true },
                { key: "esportes_atividades", label: "Esportes", isList: true },
                { key: "hobbies", label: "Hobbies", isList: true },
                { key: "tempo_livre", label: "Tempo Livre" },
              ]}
            />

            <PersonaCard
              icon={<Calendar className="h-4 w-4" />}
              title="Rotina Semanal"
              data={persona.rotina_semanal}
              fields={[
                { key: "segunda_a_sexta", label: "Seg–Sex" },
                { key: "sabado", label: "Sábado" },
                { key: "domingo", label: "Domingo" },
                { key: "habitos_fixos", label: "Hábitos Fixos", isList: true },
                { key: "posts_recorrentes", label: "Posts Recorrentes", isList: true },
              ]}
            />

            <PersonaCard
              icon={<Users className="h-4 w-4" />}
              title="Relacionamentos"
              data={persona.relacoes}
              fields={[
                { key: "estado_civil", label: "Estado Civil" },
                { key: "filhos", label: "Filhos" },
                { key: "pessoas_proximas", label: "Pessoas Próximas", isList: true },
                { key: "aparece_com_familia", label: "Aparece com Família", isBool: true },
              ]}
            />

            <PersonaCard
              icon={<Briefcase className="h-4 w-4" />}
              title="Contexto Profissional"
              data={persona.contexto_profissional}
              fields={[
                { key: "temas_principais", label: "Temas Principais", isList: true },
                { key: "especialidades", label: "Especialidades", isList: true },
                { key: "conteudo_preferido_publico", label: "Conteúdo Preferido", isList: true },
                { key: "temas_evitados", label: "Temas Evitados", isList: true },
              ]}
            />

            <PersonaCard
              icon={<ShoppingBag className="h-4 w-4" />}
              title="Marcas e Parcerias"
              data={persona.marcas_e_parcerias}
              fields={[
                { key: "marcas_representadas", label: "Marcas Representadas", isList: true },
                { key: "produtos_frequentes", label: "Produtos Frequentes", isList: true },
                { key: "marcas_desejadas", label: "Marcas Desejadas", isList: true },
              ]}
            />

            <PersonaCard
              icon={<Building className="h-4 w-4" />}
              title="Lugares Frequentes"
              data={persona.lugares_frequentes}
              fields={[
                { key: "locais", label: "Locais", isList: true },
              ]}
            />

            <PersonaCard
              icon={<MessageCircle className="h-4 w-4" />}
              title="Personalidade Digital"
              data={persona.regras_de_decisao}
              fields={[
                { key: "estilo_comunicacao", label: "Estilo de Comunicação" },
                { key: "frase_identidade", label: "Frase de Identidade" },
              ]}
            />

            <PersonaCard
              icon={<Shield className="h-4 w-4" />}
              title="Regras Comerciais"
              data={{
                marcas_representadas: persona.marcas_representadas,
                marcas_proibidas: persona.marcas_proibidas,
                categorias_sensiveis: persona.categorias_sensiveis,
                concorrentes_diretos: persona.concorrentes_diretos,
                collab_permitida: persona.collab_permitida,
              }}
              fields={[
                { key: "marcas_representadas", label: "Marcas Representadas", isList: true },
                { key: "marcas_proibidas", label: "⚠️ Marcas Proibidas", isList: true },
                { key: "concorrentes_diretos", label: "Concorrentes Diretos", isList: true },
                { key: "categorias_sensiveis", label: "Categorias Sensíveis", isList: true },
                { key: "collab_permitida", label: "Collab Permitida", isBool: true },
              ]}
            />
          </div>
        </>
      )}

      {/* Biblioteca de Assets */}
      <InfluencerAssetsSection influencerId={influencerId} />


      {/* Observabilidade do Agente */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Brain className="h-4 w-4" />
            Observabilidade do Agente
          </CardTitle>
          <CardDescription className="text-xs">
            Logs de decisão, score de confiança, explicabilidade e conflitos comerciais
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AgentObservabilityPanel influencerId={influencerId} />
        </CardContent>
      </Card>

      <ImportLifeModal
        open={importOpen}
        onOpenChange={setImportOpen}
        influencerId={influencerId}
        influencerName={influencerName}
        onComplete={handleComplete}
        hasExistingPersona={hasData || false}
      />
    </div>
  );
}

// ─── Persona Card Component ──────────────────────────────

interface FieldDef {
  key: string;
  label: string;
  isList?: boolean;
  isBool?: boolean;
}

function PersonaCard({ icon, title, data, fields }: { icon: React.ReactNode; title: string; data: any; fields: FieldDef[] }) {
  if (!data || typeof data !== "object") return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon} {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {fields.map((f) => {
          const value = data[f.key];
          if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) {
            return null;
          }
          return (
            <div key={f.key}>
              <p className="text-xs font-medium text-muted-foreground">{f.label}</p>
              {f.isList && Array.isArray(value) ? (
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {value.map((item: string, i: number) => (
                    <Badge key={i} variant="secondary" className="text-xs">{item}</Badge>
                  ))}
                </div>
              ) : f.isBool ? (
                <p className="text-sm">{value ? "Sim" : "Não"}</p>
              ) : (
                <p className="text-sm">{String(value)}</p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
