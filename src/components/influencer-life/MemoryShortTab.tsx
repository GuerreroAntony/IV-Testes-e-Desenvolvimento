import { useShortMemory } from "@/hooks/useInfluencerAgent";
import { Badge } from "@/components/ui/badge";
import { Clock, Brain } from "lucide-react";
import { format } from "date-fns";

interface Props {
  influencerId: string;
}

export function MemoryShortTab({ influencerId }: Props) {
  const { data: memories, isLoading } = useShortMemory(influencerId);

  if (isLoading) return <div className="text-sm text-muted-foreground p-4">Carregando...</div>;

  if (!memories || memories.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Brain className="h-8 w-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Nenhuma memória de curto prazo ativa.</p>
        <p className="text-xs mt-1">Memórias são criadas pelo motor de decisão.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-96 overflow-y-auto">
      {memories.map(m => (
        <div key={m.id} className="p-3 rounded-lg border bg-card text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="flex-1">{m.content}</p>
            <Badge variant="outline" className="text-[10px] shrink-0">{m.memory_type}</Badge>
          </div>
          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
            {m.source && <span className="bg-muted px-1.5 py-0.5 rounded">{m.source}</span>}
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Expira: {format(new Date(m.expires_at), "HH:mm")}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
