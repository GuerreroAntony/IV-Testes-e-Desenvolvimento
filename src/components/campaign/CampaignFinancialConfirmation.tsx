import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { 
  Wallet, CreditCard, CheckCircle, AlertTriangle, 
  Loader2, Plus, ArrowRight 
} from "lucide-react";
import { useUserWallet } from "@/hooks/useUserWallet";
import { 
  CampaignFinancialSummary, 
  formatCentsToBRL,
  useAddWalletCredits,
  useReserveCampaignFunds 
} from "@/hooks/useCampaignWallet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface CampaignFinancialConfirmationProps {
  campaignId: string;
  costSummary: CampaignFinancialSummary;
  onConfirm: () => void;
  onBack: () => void;
  isConfirming: boolean;
}

export function CampaignFinancialConfirmation({
  campaignId,
  costSummary,
  onConfirm,
  onBack,
  isConfirming,
}: CampaignFinancialConfirmationProps) {
  const { data: wallet, isLoading: walletLoading } = useUserWallet();
  const addCredits = useAddWalletCredits();
  const reserveFunds = useReserveCampaignFunds();

  const [addCreditsOpen, setAddCreditsOpen] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");

  const currentBalance = wallet?.balance_cents || 0;
  const hasSufficientFunds = currentBalance >= costSummary.totalCostCents;
  const missingAmount = costSummary.totalCostCents - currentBalance;

  const handleAddCredits = async () => {
    const amountValue = parseFloat(creditAmount.replace(",", "."));
    if (isNaN(amountValue) || amountValue <= 0) return;

    const amountCents = Math.round(amountValue * 100);
    await addCredits.mutateAsync({ amountCents });
    
    setAddCreditsOpen(false);
    setCreditAmount("");
  };

  const handleConfirm = async () => {
    if (!hasSufficientFunds) return;

    // Reserve funds first
    await reserveFunds.mutateAsync({
      campaignId,
      amountCents: costSummary.totalCostCents,
    });

    // Then proceed with approval flow
    onConfirm();
  };

  const suggestedAmounts = [50, 100, 200, 500];

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            Confirmação Financeira
          </CardTitle>
          <CardDescription>
            Revise o custo total e confirme o pagamento da campanha
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Cost Breakdown */}
          <div className="space-y-3">
            <h4 className="font-medium">Detalhamento de Custos</h4>
            <div className="space-y-2 p-4 rounded-lg bg-muted/50">
              {costSummary.estimates.map((est) => (
                <div key={est.influencerId} className="flex items-center justify-between">
                  <div>
                    <span className="font-medium">{est.influencerName}</span>
                    <span className="text-sm text-muted-foreground ml-2">
                      ({est.contentCount} conteúdo{est.contentCount > 1 ? "s" : ""})
                    </span>
                  </div>
                  <span className="font-semibold">{formatCentsToBRL(est.baseCostCents)}</span>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Total */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-primary/5 border border-primary/20">
            <span className="text-lg font-medium">Custo Total</span>
            <span className="text-2xl font-bold text-primary">
              {formatCentsToBRL(costSummary.totalCostCents)}
            </span>
          </div>

          <Separator />

          {/* Wallet Balance */}
          <div className="space-y-3">
            <h4 className="font-medium">Sua Carteira</h4>
            <div className={`flex items-center justify-between p-4 rounded-lg border ${
              hasSufficientFunds 
                ? "bg-green-50/50 border-green-200 dark:bg-green-950/20" 
                : "bg-red-50/50 border-red-200 dark:bg-red-950/20"
            }`}>
              <div className="flex items-center gap-2">
                <Wallet className={`h-5 w-5 ${hasSufficientFunds ? "text-green-600" : "text-red-600"}`} />
                <span>Saldo atual</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xl font-bold ${
                  hasSufficientFunds ? "text-green-600" : "text-red-600"
                }`}>
                  {walletLoading ? "..." : formatCentsToBRL(currentBalance)}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddCreditsOpen(true)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Adicionar
                </Button>
              </div>
            </div>

            {!hasSufficientFunds && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Saldo insuficiente. Adicione pelo menos{" "}
                  <strong>{formatCentsToBRL(missingAmount)}</strong> para continuar.
                </AlertDescription>
              </Alert>
            )}

            {hasSufficientFunds && (
              <Alert className="border-green-200 bg-green-50/50 dark:bg-green-950/20">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800 dark:text-green-200">
                  Saldo suficiente para a campanha!
                </AlertDescription>
              </Alert>
            )}
          </div>

          {/* Payment Info */}
          <Alert>
            <CreditCard className="h-4 w-4" />
            <AlertDescription>
              O valor será <strong>reservado</strong> da sua carteira agora.
              A cobrança final só ocorre após a aprovação do influenciador.
              Se recusada, o valor é devolvido automaticamente.
            </AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter className="flex justify-between gap-4">
          <Button variant="outline" onClick={onBack} disabled={isConfirming}>
            Voltar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!hasSufficientFunds || isConfirming || reserveFunds.isPending}
          >
            {(isConfirming || reserveFunds.isPending) ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <ArrowRight className="h-4 w-4 mr-2" />
            )}
            Confirmar e Enviar para Influenciador
          </Button>
        </CardFooter>
      </Card>

      {/* Add Credits Dialog */}
      <Dialog open={addCreditsOpen} onOpenChange={setAddCreditsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Créditos</DialogTitle>
            <DialogDescription>
              Simule a adição de créditos à sua carteira virtual.
              Em produção, isso seria integrado com gateway de pagamento.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Valor (R$)</label>
              <Input
                type="text"
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                placeholder="0,00"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {suggestedAmounts.map((amount) => (
                <Button
                  key={amount}
                  variant="outline"
                  size="sm"
                  onClick={() => setCreditAmount(amount.toString())}
                >
                  R$ {amount}
                </Button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddCreditsOpen(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleAddCredits}
              disabled={!creditAmount || addCredits.isPending}
            >
              {addCredits.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Adicionar Créditos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
