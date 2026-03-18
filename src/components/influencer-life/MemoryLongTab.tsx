import { useLongMemory } from "@/hooks/useInfluencerAgent";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Star } from "lucide-react";

interface Props {
  influencerId: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  brand: "Marca",
  audience: "Audiência",
  content_style: "Estilo de Conteúdo",
  relationships: "Relacionamentos",
  general: "Geral",
};

export function MemoryLongTab({ influencerId }: Props) {
  const { data: memories, isLoading } = useLongMemory(influencerId);

  if (isLoading) return <div className="text-sm text-muted-foreground p-4">Carregando...</div>;

  if (!memories || memories.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Nenhuma memória de longo prazo registrada.</p>
        <p className="text-xs mt-1">Memórias são consolidadas após decisões repetidas.</p>
      </div>
    );
  }

  // Group by category
  const grouped = memories.reduce((acc, m) => {
    const cat = m.category || "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(m);
    return acc;
  }, {} as Record<string, typeof memories>);

  return (
    <div className="space-y-4 max-h-96 overflow-y-auto">
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category}>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            {CATEGORY_LABELS[category] || category}
          </h4>
          <div className="space-y-2">
            {items.map(m => (
              <div key={m.id} className="p-3 rounded-lg border bg-card text-sm">
                <p>{m.summary}</p>
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Star className="h-3 w-3" />
                    Importância: {m.importance}/10
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
