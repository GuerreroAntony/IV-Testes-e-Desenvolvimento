import { useState, useCallback } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FileText,
  FilePlus,
  Building2,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { useBrandClients, useBrandClient } from "@/hooks/useBrandClients";
import {
  useContractTemplates,
  useClientContracts,
  useCreateContract,
  useUpdateContractStatus,
  useToggleSignatureRequired,
  useSignatureRequired,
  renderContractTemplate,
  type ContractPayload,
  type ClientContract,
} from "@/hooks/useClientContracts";
import { ContractPackageForm } from "@/components/contracts/ContractPackageForm";
import { ContractPreview } from "@/components/contracts/ContractPreview";
import { ContractHistory } from "@/components/contracts/ContractHistory";
import { ClientSubscriptionSummary } from "@/components/contracts/ClientSubscriptionSummary";
import { BriefQuoteManager } from "@/components/admin/BriefQuoteManager";

export default function ClientsContracts() {
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [payload, setPayload] = useState<ContractPayload | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [previewMarkdown, setPreviewMarkdown] = useState<string>("");
  const [viewContract, setViewContract] = useState<ClientContract | null>(null);

  // Queries
  const { data: allClients, isLoading: clientsLoading } = useBrandClients();
  const { data: client } = useBrandClient(selectedClientId || undefined);
  const { data: templates } = useContractTemplates();
  const { data: contracts } = useClientContracts(selectedClientId || undefined);
  const { data: signatureRequired } = useSignatureRequired(selectedClientId || undefined);

  // Mutations
  const createContract = useCreateContract();
  const updateStatus = useUpdateContractStatus();
  const toggleSignature = useToggleSignatureRequired();

  const handlePayloadChange = useCallback((p: ContractPayload) => {
    setPayload(p);
  }, []);

  // Build preview from selected template + payload
  const handleGeneratePreview = () => {
    if (!payload || !selectedTemplateId || !client) return;
    const template = templates?.find((t) => t.id === selectedTemplateId);
    if (!template) return;

    const sub = client.subscription;
    const plan = sub?.brand_plans;
    const price = sub?.agreed_monthly_price ?? plan?.monthly_price_brl ?? 0;

    const rendered = renderContractTemplate(
      template.body_template_markdown,
      payload,
      client.name,
      plan?.name || "—",
      price.toFixed(2),
      sub?.cycle_start || new Date().toISOString().split("T")[0]
    );

    setPreviewMarkdown(rendered);
  };

  // Create the contract as draft
  const handleCreateContract = async () => {
    if (!payload || !selectedTemplateId || !selectedClientId || !previewMarkdown) return;

    await createContract.mutateAsync({
      brand_client_id: selectedClientId,
      template_id: selectedTemplateId,
      contract_payload_json: payload,
      rendered_body_markdown: previewMarkdown,
    });

    // Reset preview after creation
    setPreviewMarkdown("");
  };

  const handleSendContract = async (contractId: string) => {
    if (!selectedClientId) return;
    await updateStatus.mutateAsync({ id: contractId, brand_client_id: selectedClientId, status: "sent" });
  };

  const handleRevertToDraft = async (contractId: string) => {
    if (!selectedClientId) return;
    await updateStatus.mutateAsync({ id: contractId, brand_client_id: selectedClientId, status: "draft" });
  };

  const handleToggleSignature = async () => {
    if (!selectedClientId) return;
    await toggleSignature.mutateAsync({
      brand_client_id: selectedClientId,
      enabled: !signatureRequired,
    });
  };

  const selectedClientObj = allClients?.find((c) => c.id === selectedClientId);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6" />
            Clientes B2B: Contratação
          </h1>
          <p className="text-muted-foreground">
            Defina pacotes, gere contratos e gerencie assinaturas
          </p>
        </div>

        {/* Client Selector */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Selecionar Cliente
            </CardTitle>
          </CardHeader>
          <CardContent>
            {clientsLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <Select value={selectedClientId} onValueChange={(v) => {
                setSelectedClientId(v);
                setPreviewMarkdown("");
                setPayload(null);
                setSelectedTemplateId("");
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha um cliente..." />
                </SelectTrigger>
                <SelectContent>
                  {allClients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        {c.name}
                        <Badge variant="outline" className="text-xs">
                          {c.subscription?.brand_plans?.name || "Sem plano"}
                        </Badge>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        {/* Client selected → show details */}
        {selectedClientId && client && (
          <div className="space-y-6">
            {/* Row 1: Subscription Summary + Signature Toggle */}
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <ClientSubscriptionSummary client={client as any} />
              </div>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5" />
                    Assinatura Obrigatória
                  </CardTitle>
                  <CardDescription>
                    Se ativado, o Portal do Cliente exigirá assinatura do contrato antes de liberar módulos contratados.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <Label>Exigir assinatura</Label>
                    <Switch
                      checked={signatureRequired || false}
                      onCheckedChange={handleToggleSignature}
                      disabled={toggleSignature.isPending}
                    />
                  </div>
                  {signatureRequired && (
                    <p className="text-xs text-destructive mt-2">
                      ⚠️ O cliente precisará assinar um contrato antes de acessar os módulos contratados.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Row 2: Package Form */}
            <ContractPackageForm
              onChange={handlePayloadChange}
              subscriptionData={
                client.subscription?.brand_plans
                  ? {
                      posts: client.subscription.brand_plans.included_static_posts,
                      stories: client.subscription.brand_plans.monthly_stories ?? 0,
                      videos: client.subscription.brand_plans.included_videos,
                    }
                  : undefined
              }
            />

            {/* Row 3: Template + Generate */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FilePlus className="h-5 w-5" />
                  Gerar Contrato
                </CardTitle>
                <CardDescription>
                  Selecione um template e gere o contrato com os dados do pacote
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-4 items-end">
                  <div className="flex-1 space-y-2">
                    <Label>Template</Label>
                    <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um template..." />
                      </SelectTrigger>
                      <SelectContent>
                        {templates?.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.title} ({t.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={handleGeneratePreview}
                    disabled={!selectedTemplateId || !payload}
                  >
                    Pré-visualizar
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            {previewMarkdown && (
              <>
                <ContractPreview markdown={previewMarkdown} />
                <div className="flex justify-end">
                  <Button
                    onClick={handleCreateContract}
                    disabled={createContract.isPending}
                    className="gap-2"
                  >
                    {createContract.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FilePlus className="h-4 w-4" />
                    )}
                    Salvar como Rascunho
                  </Button>
                </div>
              </>
            )}

            {/* Contract History */}
            <ContractHistory
              contracts={contracts || []}
              onSend={handleSendContract}
              onView={(c) => setViewContract(c)}
              onRevertToDraft={handleRevertToDraft}
              isSending={updateStatus.isPending}
            />

            {/* Briefing & Quote Manager */}
            <BriefQuoteManager brandClientId={selectedClientId} />
          </div>
        )}

        {/* View contract dialog */}
        <Dialog open={!!viewContract} onOpenChange={() => setViewContract(null)}>
          <DialogContent className="max-w-3xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>Contrato</DialogTitle>
            </DialogHeader>
            {viewContract?.rendered_body_markdown && (
              <ScrollArea className="h-[60vh]">
                <ContractPreview markdown={viewContract.rendered_body_markdown} />
              </ScrollArea>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
