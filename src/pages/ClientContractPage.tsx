import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import { toast } from "sonner";
import {
  FileText,
  FileCheck,
  ArrowLeft,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

// Simple markdown to html (same as admin preview)
function renderMarkdown(md: string): string {
  let html = md
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-6 mb-3 border-b pb-1">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-4">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^\s*\|(.+)\|\s*$/gm, (match) => {
      const cells = match
        .split("|")
        .filter(Boolean)
        .map((c) => c.trim());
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

export default function ClientContractPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { brandClient, signOut, isLoading: authLoading } = useBrandClientAuth();

  const [signerName, setSignerName] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [accepted, setAccepted] = useState(false);

  // Fetch the latest "sent" contract for this brand client
  const { data: contract, isLoading: contractLoading } = useQuery({
    queryKey: ["client-portal-contract", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return null;

      // First try to find a "sent" contract (pending signature)
      const { data: sent } = await supabase
        .from("client_contracts")
        .select("*")
        .eq("brand_client_id", brandClient.id)
        .eq("status", "sent")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sent) return { ...sent, _type: "pending" as const };

      // Otherwise show the latest signed contract
      const { data: signed } = await supabase
        .from("client_contracts")
        .select("*")
        .eq("brand_client_id", brandClient.id)
        .eq("status", "signed")
        .order("signed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (signed) return { ...signed, _type: "signed" as const };

      return null;
    },
    enabled: !!brandClient?.id,
  });

  // Sign contract mutation
  const signContract = useMutation({
    mutationFn: async () => {
      if (!contract || !brandClient) throw new Error("Contrato não encontrado");

      // Generate a simple hash from the payload
      const payloadStr = JSON.stringify({
        contract_id: contract.id,
        signer_name: signerName,
        signer_email: signerEmail,
        signed_at: new Date().toISOString(),
      });
      // Simple hash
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
      queryClient.invalidateQueries({ queryKey: ["client-portal-contract", brandClient?.id] });
      queryClient.invalidateQueries({ queryKey: ["client-contracts-gate", brandClient?.id] });
      toast.success("Contrato assinado com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao assinar: ${error.message}`);
    },
  });

  const handleSign = async () => {
    if (!signerName.trim() || !signerEmail.trim() || !accepted) return;
    await signContract.mutateAsync();
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/client/login");
  };

  const isLoading = authLoading || contractLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-4xl mx-auto py-8 px-4">
          <Skeleton className="h-12 w-48 mb-8" />
          <Skeleton className="h-[500px] w-full" />
        </div>
      </div>
    );
  }

  const isPending = contract?._type === "pending";
  const isSigned = contract?._type === "signed" || contract?.status === "signed";

  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />

      <main className="container max-w-4xl mx-auto py-8 px-4 space-y-6">
        {/* No contract */}
        {!contract && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">Nenhum contrato disponível</h2>
              <p className="text-muted-foreground text-center max-w-md">
                Quando um contrato for enviado para assinatura, ele aparecerá aqui.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Signed contract */}
        {contract && isSigned && (
          <>
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="flex items-center gap-4 py-4">
                <CheckCircle2 className="h-8 w-8 text-primary shrink-0" />
                <div>
                  <p className="font-semibold text-primary text-lg">Contrato Assinado</p>
                  <p className="text-sm text-muted-foreground">
                    Assinado por <strong>{contract.signed_by_name}</strong>
                    {contract.signed_at && (
                      <>
                        {" "}em{" "}
                        {new Date(contract.signed_at).toLocaleDateString("pt-BR")}
                      </>
                    )}
                  </p>
                </div>
                <Badge variant="outline" className="ml-auto text-primary border-primary">
                  Válido
                </Badge>
              </CardContent>
            </Card>

            {contract.rendered_body_markdown && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileCheck className="h-5 w-5" />
                    Documento do Contrato
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[500px] rounded-lg border bg-card p-6">
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{
                        __html: renderMarkdown(contract.rendered_body_markdown),
                      }}
                    />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {/* Pending signature */}
        {contract && isPending && (
          <>
            {/* Warning banner */}
            <Card className="border-primary/30">
              <CardContent className="flex items-center gap-4 py-4">
                <AlertCircle className="h-6 w-6 text-primary shrink-0" />
                <div>
                  <p className="font-medium">Contrato pendente de assinatura</p>
                  <p className="text-sm text-muted-foreground">
                    Leia o contrato abaixo e assine para confirmar os termos.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Contract body */}
            {contract.rendered_body_markdown && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Contrato de Prestação de Serviços
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[400px] rounded-lg border bg-card p-6">
                    <div
                      className="prose prose-sm dark:prose-invert max-w-none"
                      dangerouslySetInnerHTML={{
                        __html: renderMarkdown(contract.rendered_body_markdown),
                      }}
                    />
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            {/* Signature form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileCheck className="h-5 w-5" />
                  Assinar Contrato
                </CardTitle>
                <CardDescription>
                  Preencha seus dados para confirmar a assinatura digital
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Nome Completo *</Label>
                    <Input
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="Seu nome completo"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email *</Label>
                    <Input
                      type="email"
                      value={signerEmail}
                      onChange={(e) => setSignerEmail(e.target.value)}
                      placeholder="seu@email.com"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 rounded-lg border bg-muted/50">
                  <Checkbox
                    id="accept-terms"
                    checked={accepted}
                    onCheckedChange={(v) => setAccepted(v === true)}
                    className="mt-0.5"
                  />
                  <label htmlFor="accept-terms" className="text-sm leading-relaxed cursor-pointer">
                    Li e aceito todos os termos e condições descritos no contrato acima.
                    Confirmo que as informações fornecidas são verdadeiras.
                  </label>
                </div>

                <Button
                  onClick={handleSign}
                  disabled={
                    !signerName.trim() ||
                    !signerEmail.trim() ||
                    !accepted ||
                    signContract.isPending
                  }
                  className="w-full sm:w-auto"
                  size="lg"
                >
                  {signContract.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Assinando...
                    </>
                  ) : (
                    <>
                      <FileCheck className="h-4 w-4 mr-2" />
                      Assinar Contrato
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
