import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Receipt,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import { useAcceptQuote, useRejectQuote } from "@/hooks/useClientBriefs";

interface ProposalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposal: any | null;
  brandClientId: string;
}

export function ProposalModal({ open, onOpenChange, proposal, brandClientId }: ProposalModalProps) {
  const acceptQuote = useAcceptQuote();
  const rejectQuote = useRejectQuote();

  const lineItems = (proposal?.line_items_json || []) as Array<{
    description: string;
    qty: number;
    unit_price_cents: number;
    total_cents: number;
  }>;

  const totalCents = proposal?.total_brl_cents || 0;
  const isAccepted = proposal?.status === "accepted";
  const isSent = proposal?.status === "sent";

  const handleAccept = () => {
    if (!proposal?.id) return;
    acceptQuote.mutate(
      { id: proposal.id, brand_client_id: brandClientId },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  const handleReject = () => {
    if (!proposal?.id) return;
    rejectQuote.mutate(
      { id: proposal.id, brand_client_id: brandClientId },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Proposta Comercial
            {isAccepted && (
              <Badge className="bg-primary/10 text-primary ml-2">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Aceita
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isAccepted
              ? "Esta proposta foi aceita."
              : isSent
              ? "Revise os itens e valores abaixo."
              : "Nenhuma proposta disponível no momento."}
          </DialogDescription>
        </DialogHeader>

        {proposal ? (
          <>
            <ScrollArea className="max-h-[50vh]">
              <div className="space-y-3">
                {/* Line items */}
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium">Item</th>
                        <th className="text-center px-3 py-2 font-medium">Qtd</th>
                        <th className="text-right px-3 py-2 font-medium">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item, i) => (
                        <tr key={i} className="border-t">
                          <td className="px-3 py-2">{item.description}</td>
                          <td className="px-3 py-2 text-center">{item.qty}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            R$ {(item.total_cents / 100).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-muted/50 border-t-2">
                      <tr>
                        <td colSpan={2} className="px-3 py-2 font-semibold">Total</td>
                        <td className="px-3 py-2 text-right font-bold font-mono">
                          R$ {(totalCents / 100).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Notes */}
                {proposal.notes && (
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground mb-1">Observações</p>
                    <p className="text-sm">{proposal.notes}</p>
                  </div>
                )}

                {/* Accepted info */}
                {isAccepted && proposal.accepted_at && (
                  <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/20">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span className="text-sm">
                      Aceita em {new Date(proposal.accepted_at).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Action buttons */}
            {isSent && (
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={handleReject}
                  disabled={rejectQuote.isPending}
                  className="flex-1"
                >
                  {rejectQuote.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Recusar
                </Button>
                <Button
                  onClick={handleAccept}
                  disabled={acceptQuote.isPending}
                  className="flex-1"
                >
                  {acceptQuote.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                  )}
                  Aceitar Proposta
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Receipt className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Nenhuma proposta disponível ainda.</p>
            <p className="text-xs mt-1">A proposta será enviada após a análise do briefing.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
