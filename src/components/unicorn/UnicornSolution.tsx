import { Card, CardContent } from "@/components/ui/card";
import { Factory, Users, Fingerprint, Palette, Image, BookOpen, Heart, Zap } from "lucide-react";
import ecosystemVisual from "@/assets/unicorn/ecosystem-visual.jpg";

const modules = [
  { icon: Factory, name: "Fábrica de Conteúdo" },
  { icon: Users, name: "Influencers Virtuais" },
  { icon: Fingerprint, name: "Gêmeos Digitais" },
  { icon: Palette, name: "Agência de Criação" },
  { icon: Image, name: "Banco de Imagens" },
  { icon: BookOpen, name: "Brand Guide" },
  { icon: Heart, name: "Vida do Influencer" },
  { icon: Zap, name: "Automação" },
];

export function UnicornSolution() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">A Solução</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">Influencer OS</h2>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Uma plataforma unificada que cria, gerencia e dá vida a influenciadores digitais como ativos operacionais.
        </p>
      </div>

      {/* Ecosystem visual */}
      <div className="relative rounded-2xl overflow-hidden border border-primary/20">
        <img
          src={ecosystemVisual}
          alt="Ecossistema Influencer OS"
          className="w-full h-[280px] md:h-[360px] object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
      </div>

      <Card className="bg-gradient-to-br from-primary/5 via-card to-card border-primary/20">
        <CardContent className="p-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {modules.map((m) => (
              <div
                key={m.name}
                className="flex flex-col items-center gap-3 p-4 rounded-xl bg-background/50 border border-border/30 hover:border-primary/30 transition-colors"
              >
                <div className="rounded-xl bg-primary/10 p-3">
                  <m.icon className="h-6 w-6 text-primary" />
                </div>
                <span className="text-sm font-medium text-foreground text-center">{m.name}</span>
              </div>
            ))}
          </div>

          {/* Visual connections */}
          <div className="flex justify-center pt-6">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="h-px w-8 bg-primary/30" />
              <span>Todos conectados</span>
              <div className="h-px w-8 bg-primary/30" />
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
