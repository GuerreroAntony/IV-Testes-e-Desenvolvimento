import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  CreditCard,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

interface FinancialModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subscription: {
    id: string;
    plan_name?: string;
    plan_code?: string;
    status: "active" | "grace" | "suspended";
    cycle_start: string;
    cycle_end: string;
    monthly_price?: number;
    is_legacy?: boolean;
  } | null;
  daysRemaining: number;
}

const statusConfig = {
  active: {
    label: "Ativo",
    color: "bg-primary/10 text-primary",
    icon: CheckCircle2,
  },
  grace: {
    label: "Em Carência",
    color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
    icon: AlertCircle,
  },
  suspended: {
    label: "Suspenso",
    color: "bg-destructive/10 text-destructive",
    icon: AlertCircle,
  },
};

export function FinancialModal({ open, onOpenChange, subscription, daysRemaining }: FinancialModalProps) {
  const status = subscription?.status || "active";
  const config = statusConfig[status];
  const StatusIcon = config.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Meu Plano
          </DialogTitle>
          <DialogDescription>
            Detalhes do seu plano e ciclo de pagamento.
          </DialogDescription>
        </DialogHeader>

        {subscription ? (
          <div className="space-y-4">
            {/* Plan header */}
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <p className="text-xl font-bold">{subscription.plan_name || "Sem plano"}</p>
                {subscription.monthly_price != null && (
                  <p className="text-sm text-muted-foreground">
                    R$ {subscription.monthly_price.toFixed(0)}/mês
                  </p>
                )}
              </div>
              <Badge className={config.color}>
                <StatusIcon className="h-3 w-3 mr-1" />
                {config.label}
              </Badge>
            </div>

            {/* Days remaining */}
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <Clock className="h-5 w-5 text-primary" />
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Dias restantes</p>
                <p className={`text-2xl font-bold ${daysRemaining <= 3 ? "text-destructive" : "text-primary"}`}>
                  {Math.max(0, daysRemaining)}
                </p>
              </div>
            </div>

            {/* Cycle dates */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">Início</p>
                </div>
                <p className="font-medium text-sm">
                  {new Date(subscription.cycle_start).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">Renovação</p>
                </div>
                <p className="font-medium text-sm">
                  {new Date(subscription.cycle_end).toLocaleDateString("pt-BR")}
                </p>
              </div>
            </div>

            {/* Warning */}
            {(status === "grace" || status === "suspended") && (
              <div className="p-3 bg-destructive/10 rounded-lg flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-destructive">
                    {status === "suspended" ? "Assinatura suspensa" : "Período de carência"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {status === "suspended"
                      ? "Regularize para voltar a gerar conteúdos."
                      : "Realize o pagamento para continuar gerando conteúdos."}
                  </p>
                </div>
              </div>
            )}

            {subscription.is_legacy && (
              <Badge variant="outline" className="text-xs">Plano Legacy</Badge>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Nenhum plano ativo.</p>
            <p className="text-xs mt-1">O plano será ativado após a assinatura do contrato.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
