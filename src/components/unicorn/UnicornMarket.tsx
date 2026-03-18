import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Eye, BarChart3, Rocket } from "lucide-react";
import marketVisual from "@/assets/unicorn/market-visual.jpg";

const insights = [
  { icon: Rocket, text: "Influencers virtuais ainda estão no início" },
  { icon: Eye, text: "Marcas querem previsibilidade" },
  { icon: BarChart3, text: "Agências querem margem" },
  { icon: TrendingUp, text: "Criadores querem escala" },
];

export function UnicornMarket() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Mercado</span>
        <h2 className="text-3xl md:text-5xl font-bold text-foreground">
          O mercado de influência virtual vai ultrapassar{" "}
          <span className="text-primary">R$200 bilhões até 2030</span>{" "}
          <span className="text-muted-foreground text-lg font-normal">(fonte: Folha de São Paulo)</span>
        </h2>
        <p className="text-xl text-muted-foreground max-w-lg mx-auto">
          Mas ainda opera como artesanato.
          <br />
          <span className="text-foreground font-medium">Nós transformamos em indústria.</span>
        </p>
      </div>

      {/* Market growth visual */}
      <div className="relative rounded-2xl overflow-hidden border border-primary/20">
        <img
          src={marketVisual}
          alt="Crescimento exponencial do mercado"
          className="w-full h-[240px] md:h-[320px] object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background/50 to-transparent" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
        {insights.map((item) => (
          <Card key={item.text} className="bg-card/60 border-border/40">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="rounded-lg bg-primary/10 p-2.5 shrink-0">
                <item.icon className="h-5 w-5 text-primary" />
              </div>
              <span className="text-sm font-medium text-foreground">{item.text}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
