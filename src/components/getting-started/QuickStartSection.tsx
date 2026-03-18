import { Timer, ChevronRight, Play, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface QuickStepProps {
  time: string;
  title: string;
  steps: string[];
  route?: string;
}

function QuickStep({ time, title, steps, route }: QuickStepProps) {
  const navigate = useNavigate();
  return (
    <div className="flex gap-4 py-3 border-b border-border/50 last:border-0">
      <div className="shrink-0 w-20">
        <Badge variant="outline" className="font-mono text-xs w-full justify-center">
          {time}
        </Badge>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h4 className="font-medium text-sm">{title}</h4>
          {route && (
            <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 px-2" onClick={() => navigate(route)}>
              Abrir <ExternalLink className="h-3 w-3" />
            </Button>
          )}
        </div>
        <ul className="space-y-0.5">
          {steps.map((step, i) => (
            <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
              <ChevronRight className="h-3 w-3 text-primary shrink-0 mt-0.5" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function QuickStartSection() {
  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Timer className="h-5 w-5 text-primary" />
          Quick Start — 15 Minutos
        </CardTitle>
        <CardDescription>
          Roteiro rápido para conhecer as principais funcionalidades
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QuickStep
          time="0–3 min"
          title="Verificar ambiente"
          route="/automation"
          steps={[
            "Checar se Modo Teste está ativo (badge no header)",
            "Verificar status de integrações em Automação",
            "Conferir se há influenciadores cadastrados no Dashboard",
          ]}
        />
        <QuickStep
          time="3–6 min"
          title="Escolher influencer e gerar conteúdo"
          route="/dashboard"
          steps={[
            "Selecionar um influenciador ativo no Dashboard",
            "Ir para Fábrica de Conteúdo e gerar 1 post",
            "Verificar que a imagem e legenda foram criadas",
          ]}
        />
        <QuickStep
          time="6–9 min"
          title="Aprovar e baixar conteúdo"
          route="/content-factory"
          steps={[
            "Na Fábrica de Conteúdo, revisar o conteúdo gerado",
            "Aprovar o conteúdo",
            "Baixar a imagem e copiar a legenda",
          ]}
        />
        <QuickStep
          time="9–12 min"
          title="Gerar criativo na Agência"
          steps={[
            "Acessar um cliente B2B com flag de Agência ativa",
            "No portal do cliente, abrir Agência",
            "Descrever um criativo e gerar com IA",
            "Conferir resultado no Banco de Imagens",
          ]}
        />
        <QuickStep
          time="12–15 min"
          title="Simular Vida do Influencer"
          route="/influencer-life"
          steps={[
            "Selecionar um influenciador na Vida do Influencer",
            "Gerar tarefas diárias",
            "Simular uma decisão do agente",
            "Verificar log de decisões",
          ]}
        />
      </CardContent>
    </Card>
  );
}
