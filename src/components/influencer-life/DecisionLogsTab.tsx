import { useDecisionLogs, useSimulateDecision } from "@/hooks/useInfluencerAgent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollText, Sparkles, Loader2, CheckCircle2, Circle } from "lucide-react";
import { format } from "date-fns";

interface Props {
  influencerId: string;
}

const MOOD_EMOJI: Record<string, string> = {
  enthusiastic: "🔥",
  thoughtful: "🤔",
  playful: "😄",
  professional: "💼",
  empathetic: "💛",
  neutral: "⚪",
};

export function DecisionLogsTab({ influencerId }: Props) {
  const { data: logs, isLoading } = useDecisionLogs(influencerId);
  const simulate = useSimulateDecision();

  const handleSimulate = () => {
    simulate.mutate({ influencer_id: influencerId, decision_type: "content", trigger_source: "user_click" });
  };

  if (isLoading) return <div className="text-sm text-muted-foreground p-4">Carregando...</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{logs?.length || 0} decisões registradas</p>
        <Button size="sm" variant="outline" onClick={handleSimulate} disabled={simulate.isPending}>
          {simulate.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
          Simular Decisão
        </Button>
      </div>

      {!logs || logs.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <ScrollText className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Nenhuma decisão registrada.</p>
          <p className="text-xs mt-1">Clique em "Simular Decisão" para gerar a primeira.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {logs.map(log => (
            <div key={log.id} className="p-3 rounded-lg border bg-card text-sm space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {log.simulated ? (
                    <Badge variant="secondary" className="text-[10px]">Simulado</Badge>
                  ) : (
                    <Badge variant="default" className="text-[10px]">Executado</Badge>
                  )}
                  <Badge variant="outline" className="text-[10px]">{log.decision_type}</Badge>
                  {log.metadata_json?.mood && (
                    <span className="text-xs">{MOOD_EMOJI[log.metadata_json.mood] || ""}</span>
                  )}
                </div>
                <span className="text-[10px] text-muted-foreground shrink-0">
                  {format(new Date(log.created_at), "HH:mm")}
                </span>
              </div>
              <p className="font-medium">{log.decision}</p>
              {log.justification && (
                <p className="text-xs text-muted-foreground">{log.justification}</p>
              )}
              {log.suggested_action && (
                <div className="flex items-start gap-1.5 text-xs bg-muted/50 p-2 rounded">
                  <CheckCircle2 className="h-3 w-3 mt-0.5 text-primary shrink-0" />
                  <span>{log.suggested_action}</span>
                </div>
              )}
              {log.metadata_json?.confidence != null && (
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span>Confiança: {Math.round(log.metadata_json.confidence * 100)}%</span>
                  {log.trigger_source && <span>• Trigger: {log.trigger_source}</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
