import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  Clock, 
  AlertCircle, 
  Loader2, 
  Check,
  Calendar
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PaymentCardProps {
  subscription: {
    id: string;
    plan_name?: string;
    plan_code?: string;
    status: 'active' | 'grace' | 'suspended';
    cycle_start: string;
    cycle_end: string;
    monthly_price?: number;
    revenue_share_percent?: number;
    is_legacy?: boolean;
  } | null;
  daysRemaining: number;
  onPaymentSuccess: () => void;
}

const statusColors = {
  active: "bg-primary/10 text-primary",
  grace: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  suspended: "bg-destructive/10 text-destructive",
};

const statusLabels = {
  active: "Ativo",
  grace: "Em Carência",
  suspended: "Suspenso",
};

export function PaymentCard({ subscription, daysRemaining, onPaymentSuccess }: PaymentCardProps) {
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const status = subscription?.status || 'active';
  const needsPayment = status === 'grace' || status === 'suspended' || daysRemaining <= 0;

  const handleSimulatePayment = async () => {
    if (!subscription?.id) return;
    
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke('simulate-payment-success', {
        body: { subscription_id: subscription.id }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success("Pagamento processado com sucesso!");
      setShowPaymentModal(false);
      onPaymentSuccess();
    } catch (err: any) {
      toast.error(err.message || "Erro ao processar pagamento");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      <Card className={needsPayment ? "border-destructive/50" : ""}>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Pagamento
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold">{subscription?.plan_name || "Sem plano"}</p>
              <div className="flex items-center gap-2 mt-1">
                {subscription?.monthly_price && (
                  <span className="text-sm text-muted-foreground">
                    R$ {subscription.monthly_price.toFixed(0)}/mês
                  </span>
                )}
                {subscription?.is_legacy && (
                  <Badge variant="outline" className="text-xs">Legacy</Badge>
                )}
              </div>
            </div>
            <Badge className={statusColors[status]}>
              {statusLabels[status]}
            </Badge>
          </div>

          {/* Revenue Share removed - only applies to external collabs, shown elsewhere */}
          
          {/* Cycle Info */}
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <Clock className="h-5 w-5 text-primary" />
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Dias restantes</p>
                <p className={`text-xl font-bold ${daysRemaining <= 3 ? 'text-destructive' : 'text-primary'}`}>
                  {daysRemaining > 0 ? daysRemaining : 0}
                </p>
              </div>
            </div>

            {subscription?.cycle_end && (
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Próxima renovação</p>
                  <p className="font-medium">
                    {new Date(subscription.cycle_end).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Warning for grace/suspended */}
          {needsPayment && (
            <div className="p-3 bg-destructive/10 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-destructive">
                  {status === 'suspended' 
                    ? "Assinatura suspensa" 
                    : status === 'grace'
                    ? "Período de carência"
                    : "Ciclo expirado"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {status === 'suspended'
                    ? "Regularize para voltar a gerar conteúdos."
                    : "Realize o pagamento para continuar gerando conteúdos."}
                </p>
              </div>
            </div>
          )}

          {/* Payment Button */}
          {needsPayment && (
            <Button 
              className="w-full" 
              onClick={() => setShowPaymentModal(true)}
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Pagar Agora
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Payment Modal */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Simulação de Pagamento
            </DialogTitle>
            <DialogDescription>
              Ambiente de testes - nenhuma cobrança real será feita.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Plano</span>
                <span className="font-medium">{subscription?.plan_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Período</span>
                <span className="font-medium">30 dias</span>
              </div>
            </div>

            <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg text-sm text-center">
              ℹ️ Este é um pagamento simulado para fins de teste.
            </div>

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowPaymentModal(false)}
                disabled={isProcessing}
              >
                Cancelar
              </Button>
              <Button 
                className="flex-1" 
                onClick={handleSimulatePayment}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 mr-2" />
                )}
                Confirmar Pagamento
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
