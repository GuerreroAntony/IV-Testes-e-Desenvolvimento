import { Card, CardContent } from "@/components/ui/card";
import { Shield, Eye, Sliders, History } from "lucide-react";
import controlVisual from "@/assets/unicorn/control-visual.jpg";

const controls = [
  { icon: Shield, title: "Admin controla tudo", description: "Acesso total a todos os módulos, influencers e configurações." },
  { icon: Eye, title: "Cliente vê apenas o que contratou", description: "Portal isolado com visibilidade restrita ao escopo do contrato." },
  { icon: Sliders, title: "Influencer age dentro de limites", description: "Autonomia configurável, sempre governada por regras e identidade." },
  { icon: History, title: "Tudo versionado e auditável", description: "Decisões, conteúdos e ações rastreáveis e reversíveis." },
];

export function UnicornControl() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Governança</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">Controle Total</h2>
        <p className="text-lg text-muted-foreground">
          Influenciadores não são caóticos.{" "}
          <span className="text-foreground font-medium">Eles são governados.</span>
        </p>
      </div>

      {/* Control center visual */}
      <div className="relative rounded-2xl overflow-hidden border border-border/30">
        <img
          src={controlVisual}
          alt="Central de controle"
          className="w-full h-[260px] md:h-[340px] object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {controls.map((c) => (
          <Card key={c.title} className="bg-card/60 border-border/40">
            <CardContent className="flex items-start gap-4 p-6">
              <div className="rounded-lg bg-primary/10 p-2.5 shrink-0">
                <c.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-1">{c.title}</h3>
                <p className="text-sm text-muted-foreground">{c.description}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
