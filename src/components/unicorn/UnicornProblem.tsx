import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, Users, Clock, Palette, Wrench } from "lucide-react";

const problems = [
  { icon: Users, text: "Agências escalam pessoas, não sistemas" },
  { icon: Clock, text: "Criadores dependem de tempo humano" },
  { icon: Palette, text: "Marcas sofrem com banco de imagens, consistência e custo" },
  { icon: Wrench, text: "Automação atual é frágil, fragmentada e manual" },
];

export function UnicornProblem() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-5 w-5" />
          <span className="text-sm font-semibold uppercase tracking-wider">O Problema</span>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          O mercado de influência cresceu.
          <br />
          <span className="text-muted-foreground">As ferramentas não.</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {problems.map((p) => (
          <Card key={p.text} className="bg-card/60 border-border/40">
            <CardContent className="flex items-start gap-4 p-6">
              <div className="rounded-lg bg-destructive/10 p-2.5 shrink-0">
                <p.icon className="h-5 w-5 text-destructive" />
              </div>
              <p className="text-foreground/90 text-base leading-relaxed">{p.text}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-center text-lg text-muted-foreground max-w-lg mx-auto">
        Influência virou infraestrutura.
        <br />
        <span className="text-foreground font-medium">Mas ninguém construiu o sistema operacional.</span>
      </p>
    </section>
  );
}
