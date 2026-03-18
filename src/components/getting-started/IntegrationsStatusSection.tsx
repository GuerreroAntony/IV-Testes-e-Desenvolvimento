import { CheckCircle, AlertTriangle, Clock, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type StatusType = "stable" | "fragile" | "mocked" | "experimental";

interface Integration {
  name: string;
  status: StatusType;
  description: string;
}

const STATUS_CONFIG: Record<StatusType, { icon: React.ElementType; label: string; color: string }> = {
  stable: { icon: CheckCircle, label: "Estável", color: "text-green-500 bg-green-500/10 border-green-500/30" },
  fragile: { icon: AlertTriangle, label: "Frágil", color: "text-amber-500 bg-amber-500/10 border-amber-500/30" },
  mocked: { icon: Clock, label: "Mocked", color: "text-blue-500 bg-blue-500/10 border-blue-500/30" },
  experimental: { icon: AlertTriangle, label: "Experimental", color: "text-orange-500 bg-orange-500/10 border-orange-500/30" },
};

const INTEGRATIONS: Integration[] = [
  {
    name: "Lovable AI (Gemini/GPT)",
    status: "stable",
    description: "Core da plataforma. Gera textos, personas, legendas, decisões. Sem dependência de chave externa.",
  },
  {
    name: "Nano Banana (Imagens)",
    status: "stable",
    description: "Geração de imagens para posts, stories e identidade visual. API própria.",
  },
  {
    name: "Instagram Publisher",
    status: "fragile",
    description: "Publicação automática no Instagram. Depende de OAuth e Graph API, que pode revogar tokens sem aviso.",
  },
  {
    name: "HeyGen (Vídeo Avatar)",
    status: "fragile",
    description: "Geração de vídeos com avatar falante. Dependente de créditos e treinamento de avatar.",
  },
  {
    name: "ElevenLabs (Voz)",
    status: "fragile",
    description: "Clonagem de voz e text-to-speech. Créditos limitados por tier da conta.",
  },
  {
    name: "Runway (Vídeo Gen)",
    status: "experimental",
    description: "Geração de vídeos curtos a partir de imagem. API experimental, resultados variáveis.",
  },
  {
    name: "MercadoPago",
    status: "mocked",
    description: "Pagamentos B2B. Integração simulada — nenhum pagamento real é processado.",
  },
  {
    name: "Scheduler / Calendário",
    status: "stable",
    description: "Agendamento de conteúdo. Estável, mas a publicação real depende do Instagram Publisher.",
  },
];

export function IntegrationsStatusSection() {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Status das Integrações</h3>
      <p className="text-sm text-muted-foreground">
        Visão honesta de cada integração. "Frágil" significa que funciona mas pode falhar por fatores externos.
      </p>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left font-medium p-3">Integração</th>
                  <th className="text-left font-medium p-3 w-28">Status</th>
                  <th className="text-left font-medium p-3">Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {INTEGRATIONS.map((integration) => {
                  const config = STATUS_CONFIG[integration.status];
                  const Icon = config.icon;
                  return (
                    <tr key={integration.name} className="border-b border-border/50 last:border-0">
                      <td className="p-3 font-medium">{integration.name}</td>
                      <td className="p-3">
                        <Badge variant="outline" className={`gap-1 ${config.color}`}>
                          <Icon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground text-xs">{integration.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
