import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Wallet, CreditCard, AlertTriangle, CheckCircle2, Clock, Ban } from "lucide-react";
import { 
  useUserWallet, 
  useSubscriptionPlans, 
  usePayInfluencerSubscription,
  formatCentsToBRL 
} from "@/hooks/useUserWallet";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface InfluencerSubscriptionCardProps {
  influencerId: string;
  influencerName: string;
  currentPlan: string | null;
  subscriptionStatus: string | null;
  validUntil: string | null;
  billingMethod: string | null;
  nextBillingDate: string | null;
}

export function InfluencerSubscriptionCard({
  influencerId,
  influencerName,
  currentPlan,
  subscriptionStatus,
  validUntil,
  billingMethod,
  nextBillingDate,
}: InfluencerSubscriptionCardProps) {
  const { data: wallet } = useUserWallet();
  const { data: plans, isLoading: plansLoading } = useSubscriptionPlans();
  const paySubscription = usePayInfluencerSubscription();
  const [selectedPlan, setSelectedPlan] = useState<string>(currentPlan || "basic");

  const getStatusBadge = () => {
    switch (subscriptionStatus) {
      case "active":
        return (
          <Badge className="bg-green-500/20 text-green-700 border-green-300">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Ativo
          </Badge>
        );
      case "overdue":
        return (
          <Badge className="bg-amber-500/20 text-amber-700 border-amber-300">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Pendente
          </Badge>
        );
      case "paused":
        return (
          <Badge className="bg-gray-500/20 text-gray-700 border-gray-300">
            <Clock className="w-3 h-3 mr-1" />
            Pausado
          </Badge>
        );
      case "canceled":
        return (
          <Badge className="bg-red-500/20 text-red-700 border-red-300">
            <Ban className="w-3 h-3 mr-1" />
            Cancelado
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            Sem assinatura
          </Badge>
        );
    }
  };

  const selectedPlanData = plans?.find(p => p.id === selectedPlan);
  const hasEnoughBalance = wallet && selectedPlanData && wallet.balance_cents >= selectedPlanData.price_cents;

  const handlePaySubscription = async () => {
    if (!selectedPlan) return;
    await paySubscription.mutateAsync({
      influencerId,
      planId: selectedPlan,
    });
  };

  const isExpired = validUntil ? new Date(validUntil) < new Date() : true;
  const showPayButton = !subscriptionStatus || subscriptionStatus !== "active" || isExpired;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Assinatura</CardTitle>
            <CardDescription>Plano de geração de conteúdo</CardDescription>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Status */}
        {subscriptionStatus === "active" && validUntil && (
          <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
            <p className="text-sm text-green-700 dark:text-green-300">
              <strong>Plano {currentPlan === "advanced" ? "Avançado" : currentPlan === "intermediate" ? "Intermediário" : "Básico"}</strong>
              <br />
              Válido até: {format(new Date(validUntil), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </p>
          </div>
        )}

        {subscriptionStatus === "overdue" && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-sm text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 inline mr-1" />
              <strong>Pagamento pendente!</strong>
              <br />
              A geração de conteúdo está pausada. Pague para continuar.
            </p>
          </div>
        )}

        {/* Plan Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Escolher plano</label>
          <Select value={selectedPlan} onValueChange={setSelectedPlan} disabled={plansLoading}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione um plano" />
            </SelectTrigger>
            <SelectContent>
              {plans?.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.name} - {formatCentsToBRL(plan.price_cents)}/mês ({plan.description})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Wallet Balance */}
        <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm">Saldo da Carteira</span>
          </div>
          <span className="font-semibold">
            {wallet ? formatCentsToBRL(wallet.balance_cents) : "R$ 0,00"}
          </span>
        </div>

        {/* Payment Button */}
        {showPayButton && (
          <div className="space-y-2">
            <Button
              className="w-full"
              onClick={handlePaySubscription}
              disabled={!hasEnoughBalance || paySubscription.isPending}
            >
              {paySubscription.isPending ? (
                "Processando..."
              ) : (
                <>
                  <CreditCard className="w-4 h-4 mr-2" />
                  Pagar {selectedPlanData ? formatCentsToBRL(selectedPlanData.price_cents) : ""}
                </>
              )}
            </Button>
            
            {!hasEnoughBalance && selectedPlanData && (
              <p className="text-xs text-center text-amber-600">
                Saldo insuficiente. Você precisa de {formatCentsToBRL(selectedPlanData.price_cents - (wallet?.balance_cents || 0))} a mais.
              </p>
            )}
          </div>
        )}

        {/* Billing Method Info */}
        <div className="text-xs text-muted-foreground pt-2 border-t">
          <p>
            <strong>Método:</strong> {billingMethod === "mercadopago" ? "Mercado Pago" : "Carteira Virtual"}
          </p>
          {nextBillingDate && (
            <p>
              <strong>Próxima cobrança:</strong> {format(new Date(nextBillingDate), "dd/MM/yyyy", { locale: ptBR })}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
