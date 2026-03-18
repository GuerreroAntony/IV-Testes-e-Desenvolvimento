import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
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
  FilePlus,
  ShieldCheck,
  Loader2,
  Save,
} from "lucide-react";
import { useBrandClient } from "@/hooks/useBrandClients";
import { useClientFeatureFlags } from "@/hooks/useClientFeatureFlags";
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
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface ContractsTabProps {
  selectedClientId: string;
}

export function ContractsTab({ selectedClientId }: ContractsTabProps) {
  const [payload, setPayload] = useState<ContractPayload | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [previewMarkdown, setPreviewMarkdown] = useState<string>("");
  const [viewContract, setViewContract] = useState<ClientContract | null>(null);

  const queryClient = useQueryClient();
  const { data: client } = useBrandClient(selectedClientId);
  const { data: featureFlags } = useClientFeatureFlags(selectedClientId);
  const { data: templates } = useContractTemplates();
  const { data: contracts } = useClientContracts(selectedClientId);
  const { data: signatureRequired } = useSignatureRequired(selectedClientId);

  const createContract = useCreateContract();
  const updateStatus = useUpdateContractStatus();
  const toggleSignature = useToggleSignatureRequired();

  const handlePayloadChange = useCallback((p: ContractPayload) => {
    setPayload(p);
  }, []);

  // Save package independently to subscription
  const savePackage = useMutation({
    mutationFn: async (p: ContractPayload) => {
      const sub = client?.subscription;
      if (!sub?.id) throw new Error("Cliente não possui assinatura ativa");

      // Update subscription with package values
      const { error } = await supabase
        .from("brand_subscriptions")
        .update({
          extra_internal_assets: p.extra_internal_campaigns,
          plan_id: p.plan_id || sub.plan_id,
        })
        .eq("id", sub.id);

      if (error) throw error;

      // Update feature flags for agency_module and image_bank
      const flags = [
        { key: "feature_agency_module", enabled: p.agency_module },
        { key: "feature_creative_bank", enabled: p.image_bank },
      ];
      for (const flag of flags) {
        await supabase
          .from("brand_feature_flags")
          .upsert(
            { brand_client_id: selectedClientId, flag_key: flag.key, enabled: flag.enabled },
            { onConflict: "brand_client_id,flag_key" }
          );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brand-client", selectedClientId] });
      queryClient.invalidateQueries({ queryKey: ["client-feature-flags-resolved", selectedClientId] });
      toast.success("Pacote salvo com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao salvar pacote: ${error.message}`);
    },
  });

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

  const handleCreateContract = async () => {
    if (!payload || !selectedTemplateId || !selectedClientId || !previewMarkdown) return;

    await createContract.mutateAsync({
      brand_client_id: selectedClientId,
      template_id: selectedTemplateId,
      contract_payload_json: payload,
      rendered_body_markdown: previewMarkdown,
    });

    setPreviewMarkdown("");
  };

  const handleSendContract = async (contractId: string) => {
    await updateStatus.mutateAsync({ id: contractId, brand_client_id: selectedClientId, status: "sent" });
  };

  const handleRevertToDraft = async (contractId: string) => {
    await updateStatus.mutateAsync({ id: contractId, brand_client_id: selectedClientId, status: "draft" });
  };

  const handleToggleSignature = async () => {
    await toggleSignature.mutateAsync({
      brand_client_id: selectedClientId,
      enabled: !signatureRequired,
    });
  };

  if (!client) return null;

  return (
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
              Se ativado, o Portal do Cliente exigirá assinatura do contrato antes de liberar módulos.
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
        initialPayload={
          client.subscription
            ? {
                plan_id: client.subscription.plan_id || "",
                plan_name: client.subscription.brand_plans?.name || "",
                influencers_qty: 1,
                has_digital_twin: false,
                posts_qty: client.subscription.brand_plans?.included_static_posts ?? 12,
                stories_qty: client.subscription.brand_plans?.monthly_stories ?? 8,
                videos_qty: client.subscription.brand_plans?.included_videos ?? 4,
                extra_internal_campaigns: client.subscription.extra_internal_assets ?? 0,
                agency_module: featureFlags?.feature_agency_module ?? true,
                image_bank: featureFlags?.feature_creative_bank ?? false,
                storage_limit_mb: 500,
                extras: "",
              }
            : undefined
        }
      />
      <div className="flex justify-end">
        <Button
          onClick={() => payload && savePackage.mutate(payload)}
          disabled={!payload || savePackage.isPending}
          variant="outline"
          className="gap-2"
        >
          {savePackage.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar Pacote
        </Button>
      </div>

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
  );
}
