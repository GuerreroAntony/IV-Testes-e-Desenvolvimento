import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  Brain,
  GitBranch,
  Send,
  ArrowDown,
  Workflow,
  ShieldCheck,
} from "lucide-react";

const FLOW_STEPS = [
  {
    icon: MessageSquare,
    title: "Evento",
    description: "Mensagem recebida (WhatsApp / Instagram)",
    color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  {
    icon: Brain,
    title: "Agente",
    description: "Análise de contexto + memória curta e longa",
    color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
  {
    icon: GitBranch,
    title: "Decisão",
    description: "Responder · Ignorar · Escalar para humano",
    color: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  {
    icon: Send,
    title: "Ação",
    description: "Enviar mensagem · Criar conteúdo · Notificar humano",
    color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
];

export function AutomationFlowVisual() {
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Workflow className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Fluxo de Automação do Influencer (n8n)</h3>
      </div>

      {/* Flow steps */}
      <div className="flex flex-col items-center gap-0">
        {FLOW_STEPS.map((step, idx) => (
          <div key={step.title} className="w-full flex flex-col items-center">
            {/* Node */}
            <div
              className={`w-full max-w-md flex items-center gap-3 p-3 rounded-xl border-2 ${step.color}`}
            >
              <div className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 bg-background/80 border">
                <step.icon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm">{step.title}</p>
                  <Badge variant="outline" className="text-[9px] h-4 px-1.5 border-current opacity-60">
                    Simulado
                  </Badge>
                </div>
                <p className="text-xs opacity-80 mt-0.5">{step.description}</p>
              </div>
            </div>

            {/* Connector arrow */}
            {idx < FLOW_STEPS.length - 1 && (
              <div className="py-1">
                <ArrowDown className="h-5 w-5 text-muted-foreground/40" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2 p-3 rounded-lg border border-primary/20 bg-primary/5 mt-2">
        <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Este fluxo é executado via <span className="font-medium text-foreground">n8n</span> em produção.
          Aqui está em <span className="font-medium text-primary">modo simulado</span> — nenhuma ação externa é disparada.
        </p>
      </div>
    </div>
  );
}
