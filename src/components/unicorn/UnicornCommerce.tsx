import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, MousePointerClick, Phone, CreditCard, Package, ArrowDown } from "lucide-react";
import commerceVisual from "@/assets/unicorn/commerce-visual.jpg";

const conversationSteps = [
  { icon: MessageSquare, text: '"Você gostou desse colar?"' },
  { icon: MousePointerClick, text: "Clique" },
  { icon: Phone, text: "WhatsApp do influencer" },
  { icon: MessageSquare, text: "Conversa natural" },
  { icon: CreditCard, text: "Link de pagamento" },
  { icon: Package, text: "Entrega direta pela marca" },
];

export function UnicornCommerce() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-3">
        <span className="text-sm font-semibold uppercase tracking-wider text-primary">Futuro Imediato</span>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
          Venda conversacional
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        {/* Visual */}
        <div className="relative rounded-2xl overflow-hidden border border-border/30">
          <img
            src={commerceVisual}
            alt="Venda conversacional"
            className="w-full h-[320px] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/60 to-transparent" />
        </div>

        {/* Flow */}
        <Card className="bg-card/60 border-border/40">
          <CardContent className="p-6 space-y-1">
            {conversationSteps.map((step, i) => (
              <div key={i}>
                <div className="flex items-center gap-4 py-3">
                  <div className="rounded-lg bg-primary/10 p-2 shrink-0">
                    <step.icon className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-sm text-foreground">{step.text}</span>
                </div>
                {i < conversationSteps.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowDown className="h-3.5 w-3.5 text-muted-foreground/50" />
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="text-center">
        <Badge variant="outline" className="border-warning/40 text-warning px-4 py-1.5 text-sm">
          Tudo isso já está arquitetado. Hoje em modo seguro e simulado.
        </Badge>
      </div>
    </section>
  );
}
