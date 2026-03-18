import { Badge } from "@/components/ui/badge";
import { Sparkles, Brain, GitBranch, Radio, ShoppingCart, ArrowRight } from "lucide-react";

const steps = [
  {
    icon: Sparkles,
    title: "Conteúdo nasce",
    description: "Imagens, vídeos e textos são gerados automaticamente com consistência.",
    status: "Já existe",
  },
  {
    icon: Brain,
    title: "Personalidade & Memória",
    description: "Cada influencer tem tom, histórico e contexto.",
    status: "Já existe",
  },
  {
    icon: GitBranch,
    title: "Decisão",
    description: "O sistema decide como agir: postar, responder, vender ou escalar.",
    status: "Modo Simulado",
  },
  {
    icon: Radio,
    title: "Canal",
    description: "Instagram, WhatsApp, TikTok, Web — tratados como interfaces.",
    status: "Modo Simulado",
  },
  {
    icon: ShoppingCart,
    title: "Venda / Engajamento",
    description: "O influencer conversa, recomenda e vende.",
    status: "Modo Simulado",
  },
];

export function UnicornLifecycle() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Ciclo de Vida</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          Como um influencer <span className="text-primary">'vive'</span>
        </h2>
      </div>

      <div className="flex flex-col gap-4">
        {steps.map((step, i) => (
          <div key={step.title} className="flex items-stretch gap-4">
            {/* Step card */}
            <div className="flex-1 flex items-center gap-5 p-5 rounded-xl bg-card border border-border/40 hover:border-primary/30 transition-colors">
              <div className="rounded-xl bg-primary/10 p-3 shrink-0">
                <step.icon className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="font-semibold text-foreground">{step.title}</h3>
                  <Badge
                    variant="outline"
                    className={
                      step.status === "Já existe"
                        ? "border-primary/40 text-primary text-[10px]"
                        : "border-warning/40 text-warning text-[10px]"
                    }
                  >
                    {step.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </div>
            </div>

            {/* Arrow connector */}
            {i < steps.length - 1 && (
              <div className="flex items-center justify-center w-8 shrink-0">
                <div className="h-full w-px bg-border/50 relative">
                  <ArrowRight className="h-4 w-4 text-primary/50 absolute -left-[7px] bottom-0 rotate-90" />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
