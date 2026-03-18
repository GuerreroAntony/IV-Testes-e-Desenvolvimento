import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileSignature,
  FileCheck,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// Simple markdown renderer (reused from ContractPage)
function renderMarkdown(md: string): string {
  let html = md
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-6 mb-3 border-b pb-1">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-4">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^\s*\|(.+)\|\s*$/gm, (match) => {
      const cells = match.split("|").filter(Boolean).map((c) => c.trim());
      const isHeader = cells.every((c) => /^-+$/.test(c));
      if (isHeader) return "";
      return `<tr>${cells.map((c) => `<td class="border px-3 py-1.5 text-sm">${c}</td>`).join("")}</tr>`;
    })
    .replace(/^---$/gm, '<hr class="my-4 border-border" />')
    .replace(/\n\n/g, '</p><p class="mb-2">')
    .replace(/\n/g, "<br />");
  html = `<p class="mb-2">${html}</p>`;
  html = html.replace(
    /(<tr>.*?<\/tr>(\s*<tr>.*?<\/tr>)*)/gs,
    '<table class="w-full border-collapse my-4">$1</table>'
  );
  html = html.replace(/✅/g, '<span class="text-green-600">✅</span>');
  return html;
}

interface ContractModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: any | null;
  brandClientId: string;
}

export function ContractModal({ open, onOpenChange, contract, brandClientId }: ContractModalProps) {
  const queryClient = useQueryClient();
  const [signerName, setSignerName] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [accepted, setAccepted] = useState(false);

  const isSigned = contract?.status === "signed";
  const isPending = contract?.status === "sent";

  const signContract = useMutation({
    mutationFn: async () => {
      if (!contract) throw new Error("Contrato não encontrado");
      const payloadStr = JSON.stringify({
        contract_id: contract.id,
        signer_name: signerName,
        signer_email: signerEmail,
        signed_at: new Date().toISOString(),
      });
      const encoder = new TextEncoder();
      const data = encoder.encode(payloadStr);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

      const { error } = await supabase
        .from("client_contracts")
        .update({
          status: "signed",
          signed_at: new Date().toISOString(),
          signed_by_name: signerName.trim(),
          signed_by_email: signerEmail.trim().toLowerCase(),
          signature_type: "typed",
          signature_hash: hashHex,
        })
        .eq("id", contract.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding-contract", brandClientId] });
      queryClient.invalidateQueries({ queryKey: ["client-contracts-gate", brandClientId] });
      toast.success("Contrato assinado com sucesso!");
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(`Erro ao assinar: ${error.message}`);
    },
  });

  const handleSign = () => {
    if (!signerName.trim() || !signerEmail.trim() || !accepted) return;
    signContract.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5 text-primary" />
            Contrato
            {isSigned && (
              <Badge className="bg-primary/10 text-primary ml-2">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Assinado
              </Badge>
            )}
            {isPending && (
              <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300 ml-2">
                <AlertCircle className="h-3 w-3 mr-1" />
                Pendente
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isSigned
              ? `Assinado por ${contract.signed_by_name} em ${new Date(contract.signed_at).toLocaleDateString("pt-BR")}`
              : isPending
              ? "Leia o contrato e assine para confirmar os termos."
              : "Nenhum contrato disponível no momento."}
          </DialogDescription>
        </DialogHeader>

        {contract?.rendered_body_markdown ? (
          <>
            <ScrollArea className="max-h-[40vh] rounded-lg border bg-card p-4">
              <div
                className="prose prose-sm dark:prose-invert max-w-none"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(contract.rendered_body_markdown) }}
              />
            </ScrollArea>

            {/* Signature form (only for pending) */}
            {isPending && (
              <div className="space-y-4 pt-2">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-sm">Nome Completo *</Label>
                    <Input
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="Seu nome completo"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm">Email *</Label>
                    <Input
                      type="email"
                      value={signerEmail}
                      onChange={(e) => setSignerEmail(e.target.value)}
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg border bg-muted/50">
                  <Checkbox
                    id="accept-contract-terms"
                    checked={accepted}
                    onCheckedChange={(v) => setAccepted(v === true)}
                    className="mt-0.5"
                  />
                  <label htmlFor="accept-contract-terms" className="text-sm leading-relaxed cursor-pointer">
                    Li e aceito todos os termos e condições descritos no contrato acima.
                  </label>
                </div>

                <Button
                  onClick={handleSign}
                  disabled={!signerName.trim() || !signerEmail.trim() || !accepted || signContract.isPending}
                  className="w-full"
                >
                  {signContract.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <FileCheck className="h-4 w-4 mr-2" />
                  )}
                  Assinar Contrato
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <FileSignature className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Nenhum contrato disponível ainda.</p>
            <p className="text-xs mt-1">O contrato será enviado após a proposta ser aceita.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
