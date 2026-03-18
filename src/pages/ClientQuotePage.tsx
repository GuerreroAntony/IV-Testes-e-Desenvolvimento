import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import {
  useClientQuotes,
  useAcceptQuote,
  useRejectQuote,
  type QuoteLineItem,
} from "@/hooks/useClientBriefs";
import {
  ArrowLeft,
  Receipt,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  FileText,
} from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  sent: { label: "Aguardando aprovação", variant: "default" },
  accepted: { label: "Aceito", variant: "secondary" },
  rejected: { label: "Recusado", variant: "destructive" },
};

function formatCents(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export default function ClientQuotePage() {
  const navigate = useNavigate();
  const { brandClient, isLoading: authLoading } = useBrandClientAuth();
  const { data: quotes, isLoading: quotesLoading } = useClientQuotes(brandClient?.id);
  const acceptQuote = useAcceptQuote();
  const rejectQuote = useRejectQuote();

  const isLoading = authLoading || quotesLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-3xl mx-auto py-8 px-4">
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />

      <main className="container max-w-3xl mx-auto py-8 px-4 space-y-6">
        {(!quotes || quotes.length === 0) ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Receipt className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Nenhum orçamento disponível</h3>
              <p className="text-muted-foreground text-center">
                Quando nossa equipe enviar um orçamento, ele aparecerá aqui.
              </p>
            </CardContent>
          </Card>
        ) : (
          quotes.map((quote) => {
            const items = (quote.line_items_json as unknown as QuoteLineItem[]) || [];
            const status = statusConfig[quote.status] || statusConfig.sent;
            const isPending = quote.status === "sent";

            return (
              <Card key={quote.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Receipt className="h-5 w-5" />
                      Orçamento
                    </CardTitle>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <CardDescription>
                    Criado em {new Date(quote.created_at).toLocaleDateString("pt-BR")}
                    {quote.sent_at && ` · Enviado em ${new Date(quote.sent_at).toLocaleDateString("pt-BR")}`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Line Items Table */}
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 font-medium">Item</th>
                          <th className="text-center p-3 font-medium w-16">Qtd</th>
                          <th className="text-right p-3 font-medium w-28">Unitário</th>
                          <th className="text-right p-3 font-medium w-28">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-3">{item.description}</td>
                            <td className="p-3 text-center">{item.qty}</td>
                            <td className="p-3 text-right">{formatCents(item.unit_price_cents)}</td>
                            <td className="p-3 text-right font-medium">{formatCents(item.total_cents)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Total */}
                  <div className="flex justify-end">
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Total</p>
                      <p className="text-2xl font-bold">{formatCents(quote.total_brl_cents)}</p>
                    </div>
                  </div>

                  {/* Notes */}
                  {quote.notes && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-sm font-medium mb-1">Observações</p>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{quote.notes}</p>
                      </div>
                    </>
                  )}

                  {/* Accepted / Rejected info */}
                  {quote.status === "accepted" && quote.accepted_at && (
                    <div className="flex items-center gap-2 text-primary bg-primary/5 p-3 rounded-lg">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm">Aceito em {new Date(quote.accepted_at).toLocaleDateString("pt-BR")}</span>
                    </div>
                  )}

                  {quote.status === "rejected" && (
                    <div className="flex items-center gap-2 text-destructive bg-destructive/5 p-3 rounded-lg">
                      <XCircle className="h-4 w-4" />
                      <span className="text-sm">Orçamento recusado</span>
                    </div>
                  )}

                  {/* Action Buttons for pending quotes */}
                  {isPending && (
                    <div className="flex justify-end gap-3 pt-2">
                      <Button
                        variant="outline"
                        onClick={() => rejectQuote.mutate({ id: quote.id, brand_client_id: quote.brand_client_id })}
                        disabled={rejectQuote.isPending}
                      >
                        {rejectQuote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
                        Recusar
                      </Button>
                      <Button
                        onClick={() => acceptQuote.mutate({ id: quote.id, brand_client_id: quote.brand_client_id })}
                        disabled={acceptQuote.isPending}
                      >
                        {acceptQuote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                        Aceitar Orçamento
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </main>
    </div>
  );
}
