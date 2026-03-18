import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wallet, ArrowUpRight, ArrowDownLeft, CreditCard, TrendingUp } from "lucide-react";
import { 
  useUserWallet, 
  useWalletTransactions,
  formatCentsToBRL 
} from "@/hooks/useUserWallet";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

export function WalletTab() {
  const { data: wallet, isLoading: walletLoading } = useUserWallet();
  const { data: transactions, isLoading: txLoading } = useWalletTransactions(20);

  if (walletLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const getTransactionIcon = (type: string, amount: number) => {
    if (amount > 0) {
      return <ArrowDownLeft className="w-4 h-4 text-green-500" />;
    }
    return <ArrowUpRight className="w-4 h-4 text-red-500" />;
  };

  const getTransactionBadge = (type: string) => {
    switch (type) {
      case 'credit':
        return <Badge className="bg-green-500/20 text-green-700 border-green-300">Crédito</Badge>;
      case 'subscription':
        return <Badge className="bg-purple-500/20 text-purple-700 border-purple-300">Assinatura</Badge>;
      case 'debit':
        return <Badge className="bg-red-500/20 text-red-700 border-red-300">Débito</Badge>;
      case 'refund':
        return <Badge className="bg-blue-500/20 text-blue-700 border-blue-300">Reembolso</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Balance Card */}
      <Card className="bg-gradient-to-br from-primary/10 via-background to-primary/5 border-primary/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>Minha Carteira</CardTitle>
                <CardDescription>Saldo disponível para assinaturas</CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold text-foreground">
              {wallet ? formatCentsToBRL(wallet.balance_cents) : "R$ 0,00"}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Use seu saldo para pagar a mensalidade dos seus Influenciadores Virtuais
          </p>
        </CardContent>
      </Card>

      {/* Transactions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Histórico de Transações
          </CardTitle>
          <CardDescription>
            Últimas movimentações da sua carteira
          </CardDescription>
        </CardHeader>
        <CardContent>
          {txLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !transactions || transactions.length === 0 ? (
            <div className="text-center py-8">
              <CreditCard className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhuma transação ainda</p>
              <p className="text-sm text-muted-foreground mt-1">
                Suas transações aparecerão aqui quando você fizer pagamentos
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-background flex items-center justify-center">
                      {getTransactionIcon(tx.transaction_type, tx.amount_cents)}
                    </div>
                    <div>
                      <p className="font-medium text-foreground text-sm">
                        {tx.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(tx.created_at), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-semibold ${tx.amount_cents > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {tx.amount_cents > 0 ? '+' : ''}{formatCentsToBRL(tx.amount_cents)}
                    </p>
                    <div className="mt-1">
                      {getTransactionBadge(tx.transaction_type)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="border-dashed">
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground">
            <strong>Como funciona:</strong> Seu saldo é usado para pagar a mensalidade dos Influenciadores Virtuais. 
            O débito é automático quando você ativa ou renova uma assinatura. 
            Para adicionar créditos, entre em contato com o suporte.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
