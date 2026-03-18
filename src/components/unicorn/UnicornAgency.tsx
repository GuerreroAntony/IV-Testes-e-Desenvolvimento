import { Card, CardContent } from "@/components/ui/card";
import { Building2, ArrowRight, FileText, ImagePlus, Sparkles, Image, Users } from "lucide-react";

const flowSteps = [
  { icon: Building2, label: "Marca entra" },
  { icon: FileText, label: "Descreve campanha" },
  { icon: ImagePlus, label: "Sobe imagens ou ideias" },
  { icon: Sparkles, label: "Sistema gera criativos" },
  { icon: Image, label: "Banco de imagens cresce" },
  { icon: Users, label: "Usa influencers (opcional)" },
];

export function UnicornAgency() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Agência Software</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          A primeira agência que escala{" "}
          <span className="text-primary">por software.</span>
        </h2>
      </div>

      <Card className="bg-card/60 border-border/40">
        <CardContent className="p-8">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {flowSteps.map((step, i) => (
              <div key={step.label} className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-2 px-4 py-3 rounded-xl bg-background border border-border/50 min-w-[120px]">
                  <step.icon className="h-5 w-5 text-primary" />
                  <span className="text-xs font-medium text-foreground text-center">{step.label}</span>
                </div>
                {i < flowSteps.length - 1 && (
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-lg text-muted-foreground max-w-lg mx-auto">
        Não substituímos agências.
        <br />
        <span className="text-foreground font-medium">Nós damos superpoderes para elas.</span>
      </p>
    </section>
  );
}
