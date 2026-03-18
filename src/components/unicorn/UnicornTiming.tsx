import { CheckCircle2 } from "lucide-react";

const reasons = [
  "IA generativa madura",
  "Automação acessível",
  "Social commerce explodindo",
  "Marcas abertas a virtual influencers",
];

export function UnicornTiming() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Timing</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">Por que agora</h2>
      </div>

      <div className="flex flex-col items-center gap-4 max-w-md mx-auto">
        {reasons.map((r) => (
          <div
            key={r}
            className="flex items-center gap-4 w-full p-4 rounded-xl bg-card border border-border/40"
          >
            <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
            <span className="text-foreground font-medium">{r}</span>
          </div>
        ))}
      </div>

      <p className="text-center text-2xl font-bold text-foreground">
        O timing finalmente chegou.
      </p>
    </section>
  );
}
