import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sparkles, Brain, ShoppingCart, Building2, Globe, CheckCircle2 } from "lucide-react";
import heroVisual from "@/assets/unicorn/hero-visual.jpg";

const badges = [
  { label: "Conteúdo automatizado", icon: Sparkles },
  { label: "Agentes com memória", icon: Brain },
  { label: "Venda conversacional", icon: ShoppingCart },
  { label: "Operação B2B", icon: Building2 },
  { label: "Pronto para escalar globalmente", icon: Globe },
];

export function UnicornHero() {
  return (
    <section className="pt-8 space-y-8">
      <div className="text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mx-auto">
          <Sparkles className="h-4 w-4" />
          Investor Deck
        </div>

        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight tracking-tight text-foreground max-w-4xl mx-auto">
          Estamos criando a primeira{" "}
          <span className="text-primary">infraestrutura de vida digital</span>{" "}
          para influenciadores virtuais.
        </h1>

        <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto">
          Não é uma ferramenta de posts.{" "}
          <span className="text-foreground font-medium">É um sistema operacional de influência.</span>
        </p>
      </div>

      {/* Hero visual */}
      <div className="relative rounded-2xl overflow-hidden border border-border/30">
        <img
          src={heroVisual}
          alt="Influenciadora virtual digital"
          className="w-full h-[320px] md:h-[420px] object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6">
          <div className="flex flex-wrap gap-3">
            {badges.map((b) => (
              <Badge
                key={b.label}
                variant="outline"
                className="gap-2 px-4 py-2 text-sm border-border/60 bg-background/80 backdrop-blur-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                {b.label}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <div className="text-center">
        <Button size="lg" className="text-base px-8" disabled>
          Explorar o ecossistema
        </Button>
      </div>
    </section>
  );
}
