import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";

export function UnicornFooter() {
  return (
    <section className="text-center space-y-6 pt-8 pb-4 border-t border-border/30">
      <p className="text-sm text-muted-foreground max-w-lg mx-auto">
        Tudo apresentado aqui já existe no sistema ou está implementado em modo seguro e controlado.
      </p>
      <Badge className="bg-primary/10 text-primary border border-primary/30 px-5 py-2 text-sm font-semibold gap-2">
        <Shield className="h-4 w-4" />
        Investor-ready
      </Badge>
    </section>
  );
}
