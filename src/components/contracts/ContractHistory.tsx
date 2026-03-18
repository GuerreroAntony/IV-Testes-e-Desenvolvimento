import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, Send, Eye, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { ClientContract } from "@/hooks/useClientContracts";

const statusConfig: Record<string, { label: string; className: string }> = {
  draft: { label: "Rascunho", className: "bg-muted text-muted-foreground" },
  sent: { label: "Enviado", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300" },
  signed: { label: "Assinado", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" },
  declined: { label: "Recusado", className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300" },
};

interface ContractHistoryProps {
  contracts: ClientContract[];
  onSend: (contractId: string) => void;
  onView: (contract: ClientContract) => void;
  onRevertToDraft: (contractId: string) => void;
  isSending: boolean;
}

export function ContractHistory({ contracts, onSend, onView, onRevertToDraft, isSending }: ContractHistoryProps) {
  if (!contracts.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Histórico de Contratos</CardTitle>
          <CardDescription>Nenhum contrato gerado para este cliente.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Histórico de Contratos</CardTitle>
        <CardDescription>{contracts.length} contrato(s) encontrado(s)</CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-3">
            {contracts.map((contract) => {
              const status = statusConfig[contract.status] || statusConfig.draft;
              return (
                <div
                  key={contract.id}
                  className="flex items-center justify-between gap-4 rounded-lg border p-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        Contrato — {format(new Date(contract.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                      </p>
                      {contract.signed_at && (
                        <p className="text-xs text-muted-foreground">
                          Assinado por {contract.signed_by_name} em{" "}
                          {format(new Date(contract.signed_at), "dd/MM/yyyy", { locale: ptBR })}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge className={status.className}>{status.label}</Badge>
                    <Button variant="ghost" size="icon" onClick={() => onView(contract)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    {contract.status === "draft" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onSend(contract.id)}
                        disabled={isSending}
                      >
                        <Send className="h-4 w-4 mr-1" />
                        Enviar
                      </Button>
                    )}
                    {contract.status === "sent" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onRevertToDraft(contract.id)}
                        disabled={isSending}
                      >
                        <RotateCcw className="h-4 w-4 mr-1" />
                        Reverter
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
