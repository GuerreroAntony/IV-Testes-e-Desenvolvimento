import { useDecisionLogs } from "@/hooks/useInfluencerAgent";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ScrollText,
  ShieldAlert,
  Brain,
  Package,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import { format } from "date-fns";

interface Props {
  influencerId: string;
}

const CONFIDENCE_COLORS: Record<string, string> = {
  low: "text-destructive",
  medium: "text-yellow-600 dark:text-yellow-400",
  high: "text-green-600 dark:text-green-400",
};

function getConfidenceLabel(score: number) {
  if (score >= 70) return { label: "Alta", color: CONFIDENCE_COLORS.high };
  if (score >= 40) return { label: "Média", color: CONFIDENCE_COLORS.medium };
  return { label: "Baixa", color: CONFIDENCE_COLORS.low };
}

export function AgentObservabilityPanel({ influencerId }: Props) {
  const { data: logs, isLoading } = useDecisionLogs(influencerId);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  const recentLogs = (logs || []).slice(0, 10);

  if (recentLogs.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <ScrollText className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Nenhum log de decisão registrado.</p>
          <p className="text-xs mt-1">Simule uma decisão na aba "Vida do Influencer" para ver dados aqui.</p>
        </CardContent>
      </Card>
    );
  }

  // Stats
  const avgConfidence = recentLogs.reduce((sum, l) => {
    const score = l.metadata_json?.score_confianca ?? (l.metadata_json?.confidence ?? 0) * 100;
    return sum + score;
  }, 0) / recentLogs.length;

  const needsApprovalCount = recentLogs.filter(l => l.metadata_json?.needs_approval).length;
  const conflictsCount = recentLogs.filter(l => l.metadata_json?.conflitos_detectados?.length > 0).length;

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-3 grid-cols-3">
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{Math.round(avgConfidence)}%</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Confiança Média</p>
            <Progress value={avgConfidence} className="mt-2 h-1.5" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{needsApprovalCount}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Requer Aprovação</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold">{conflictsCount}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Conflitos Detectados</p>
          </CardContent>
        </Card>
      </div>

      {/* Decision Logs */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <ScrollText className="h-4 w-4" />
            Logs de Decisão Recentes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="max-h-[500px]">
            <div className="space-y-3">
              {recentLogs.map(log => {
                const meta = log.metadata_json || {};
                const score = meta.score_confianca ?? (meta.confidence ?? 0) * 100;
                const conf = getConfidenceLabel(score);

                return (
                  <div key={log.id} className="p-3 rounded-lg border bg-card text-sm space-y-2">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={log.simulated ? "secondary" : "default"} className="text-[10px]">
                          {log.simulated ? "Simulado" : "Executado"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">{log.decision_type}</Badge>
                        {meta.needs_approval && (
                          <Badge variant="destructive" className="text-[10px] gap-0.5">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Aprovação
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {format(new Date(log.created_at), "dd/MM HH:mm")}
                      </span>
                    </div>

                    {/* Decision */}
                    <p className="font-medium">{log.decision}</p>
                    {log.justification && (
                      <p className="text-xs text-muted-foreground">{log.justification}</p>
                    )}

                    {/* Confidence */}
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold ${conf.color}`}>
                        Confiança: {Math.round(score)}% ({conf.label})
                      </span>
                      <Progress value={score} className="flex-1 h-1.5" />
                    </div>

                    {/* Explainability Sections */}
                    {meta.persona_usada?.length > 0 && (
                      <DetailSection icon={<Brain className="h-3 w-3" />} title="Persona Usada">
                        {meta.persona_usada.map((p: string, i: number) => (
                          <Badge key={i} variant="secondary" className="text-[10px]">{p}</Badge>
                        ))}
                      </DetailSection>
                    )}

                    {meta.assets_selecionados?.length > 0 && (
                      <DetailSection icon={<Package className="h-3 w-3" />} title="Assets Usados">
                        {meta.assets_selecionados.map((a: string, i: number) => (
                          <Badge key={i} variant="outline" className="text-[10px]">{a}</Badge>
                        ))}
                      </DetailSection>
                    )}

                    {meta.memoria_consultada?.length > 0 && (
                      <DetailSection icon={<Clock className="h-3 w-3" />} title="Memória Consultada">
                        {meta.memoria_consultada.map((m: string, i: number) => (
                          <span key={i} className="text-[10px] text-muted-foreground block">• {m}</span>
                        ))}
                      </DetailSection>
                    )}

                    {meta.regras_comerciais_aplicadas?.length > 0 && (
                      <DetailSection icon={<ShieldAlert className="h-3 w-3" />} title="Regras Comerciais">
                        {meta.regras_comerciais_aplicadas.map((r: string, i: number) => (
                          <span key={i} className="text-[10px] text-muted-foreground block">• {r}</span>
                        ))}
                      </DetailSection>
                    )}

                    {meta.conflitos_detectados?.length > 0 && (
                      <DetailSection icon={<AlertTriangle className="h-3 w-3 text-destructive" />} title="Conflitos">
                        {meta.conflitos_detectados.map((c: string, i: number) => (
                          <span key={i} className="text-[10px] text-destructive block">⚠️ {c}</span>
                        ))}
                      </DetailSection>
                    )}

                    {meta.approval_reason && (
                      <div className="flex items-start gap-1.5 text-xs bg-destructive/10 p-2 rounded">
                        <Info className="h-3 w-3 mt-0.5 text-destructive shrink-0" />
                        <span className="text-destructive">{meta.approval_reason}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailSection({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-muted/40 p-2 rounded space-y-1">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground uppercase">
        {icon} {title}
      </div>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}
