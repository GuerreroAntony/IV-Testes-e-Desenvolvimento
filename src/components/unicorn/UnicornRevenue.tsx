import { Card, CardContent } from "@/components/ui/card";
import {
  Eye,
  ShoppingCart,
  Headphones,
  CalendarCheck,
  Megaphone,
  Building2,
  Video,
} from "lucide-react";

const revenueLines = [
  {
    icon: Eye,
    title: "Views",
    description: "Monetização direta por visualizações nos conteúdos dos influencers e gêmeos digitais.",
  },
  {
    icon: ShoppingCart,
    title: "Venda de produtos",
    description: "Comércio conversacional e vendas diretas através dos influencers virtuais.",
  },
  {
    icon: Headphones,
    title: "Agentes de cobrança e atendimento",
    description: "Serviços B2B com agentes inteligentes para cobrança, SAC e relacionamento.",
  },
  {
    icon: CalendarCheck,
    title: "Mensalidade de gêmeos e influencers",
    description: "Receita recorrente pela criação e manutenção de gêmeos digitais e influencers virtuais.",
  },
  {
    icon: Megaphone,
    title: "Campanhas publicitárias",
    description: "Marcas pagam para rodar campanhas com nossos influencers e gêmeos digitais.",
  },
  {
    icon: Building2,
    title: "Modo agência",
    description: "Plataforma white-label para agências operarem seus próprios influencers com nosso software.",
  },
  {
    icon: Video,
    title: "Produção de vídeos e comerciais",
    description: "Criação automatizada de vídeos publicitários e comerciais com personagens virtuais.",
  },
];

export function UnicornRevenue() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">
          Modelo de Negócio
        </span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          7 linhas de receita.{" "}
          <span className="text-primary">Uma só plataforma.</span>
        </h2>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Cada módulo da plataforma gera receita independente — e todos se retroalimentam.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {revenueLines.map((line) => (
          <Card
            key={line.title}
            className="bg-card/60 border-border/40 hover:border-primary/30 transition-colors"
          >
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2.5 shrink-0">
                  <line.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground text-sm">{line.title}</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {line.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
