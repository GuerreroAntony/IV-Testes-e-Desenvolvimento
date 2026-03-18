import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ArrowRight, Check, Copy, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCrmQuotes } from "@/hooks/useCrmQuotes";
import { useUpdateCrmLead, type CrmLead } from "@/hooks/useCrmLeads";
import { useCreateCrmActivity } from "@/hooks/useCrmActivities";
import { useBrandPlans, useCreateBrandClient, useCreateBrandClientUser } from "@/hooks/useBrandClients";
import { toast } from "sonner";

interface CrmConvertTabProps {
  lead: CrmLead;
}

export function CrmConvertTab({ lead }: CrmConvertTabProps) {
  const navigate = useNavigate();
  const { data: quotes } = useCrmQuotes(lead.id);
  const { data: plans } = useBrandPlans();
  const updateLead = useUpdateCrmLead();
  const createActivity = useCreateCrmActivity();
  const createBrandClient = useCreateBrandClient();
  const createUser = useCreateBrandClientUser();

  const approvedQuote = quotes?.find(q => q.status === 'approved');
  const canConvert = lead.stage === 'aprovado' && !!approvedQuote;

  const [converting, setConverting] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Form
  const [brandName, setBrandName] = useState(lead.company_name || lead.full_name);
  const [contactName, setContactName] = useState(lead.full_name);
  const [contactEmail, setContactEmail] = useState(lead.email || "");
  const [whatsapp, setWhatsapp] = useState(lead.phone_whatsapp || "");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [overridePrice, setOverridePrice] = useState(approvedQuote?.override_price_brl?.toString() || approvedQuote?.monthly_price_brl?.toString() || "");
  const [activateNow, setActivateNow] = useState(true);
  const [portalEmail, setPortalEmail] = useState(lead.email || "");
  const [portalPassword, setPortalPassword] = useState("Temp1234!");

  const handleConvert = async () => {
    if (!contactEmail.trim() || !selectedPlanId) {
      toast.error("Preencha email e selecione o plano");
      return;
    }

    setConverting(true);
    try {
      // 1) Create brand client
      const client = await createBrandClient.mutateAsync({
        name: brandName.trim(),
        contact_name: contactName.trim(),
        contact_email: contactEmail.trim().toLowerCase(),
        whatsapp: whatsapp.trim() || undefined,
        plan_id: selectedPlanId,
        agreed_monthly_price: parseFloat(overridePrice) || null,
        commercial_notes: approvedQuote?.commercial_notes || undefined,
      });

      // 2) Create portal user
      if (portalEmail.trim() && portalPassword.trim()) {
        try {
          await createUser.mutateAsync({
            brand_client_id: client.id,
            email: portalEmail.trim().toLowerCase(),
            password: portalPassword,
            name: contactName.trim(),
          });
          setCredentials({ email: portalEmail.trim().toLowerCase(), password: portalPassword });
        } catch (e: any) {
          toast.error(`Erro ao criar acesso: ${e.message}`);
        }
      }

      // 3) Update lead
      await updateLead.mutateAsync({
        id: lead.id,
        stage: 'virou_cliente',
        related_brand_client_id: client.id,
      });

      // 4) Activity
      await createActivity.mutateAsync({
        lead_id: lead.id,
        type: 'status_change',
        summary: `Lead convertido em cliente: ${brandName}`,
        metadata: { brand_client_id: client.id },
      });

      toast.success("Lead convertido em cliente com sucesso!");
      setShowCredentials(true);
    } catch (e: any) {
      toast.error(`Erro na conversão: ${e.message}`);
    } finally {
      setConverting(false);
    }
  };

  const handleCopy = async () => {
    if (!credentials) return;
    await navigator.clipboard.writeText(`Email: ${credentials.email}\nSenha: ${credentials.password}`);
    setCopied(true);
    toast.success("Credenciais copiadas!");
    setTimeout(() => setCopied(false), 2000);
  };

  if (lead.stage === 'virou_cliente') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-12 gap-4">
          <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
            <Check className="h-8 w-8 text-green-600" />
          </div>
          <h3 className="text-lg font-semibold">Este lead já virou cliente!</h3>
          {lead.related_brand_client_id && (
            <Button onClick={() => navigate(`/brand-clients/${lead.related_brand_client_id}`)}>
              <ArrowRight className="h-4 w-4 mr-2" /> Ver Cliente
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  if (!canConvert) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-12 gap-4">
          <AlertTriangle className="h-12 w-12 text-amber-500" />
          <h3 className="text-lg font-semibold">Conversão não disponível</h3>
          <p className="text-muted-foreground text-center max-w-md">
            Para converter este lead em cliente, é necessário que ele esteja no estágio "Aprovado" e tenha pelo menos um orçamento aprovado.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Converter em Cliente B2B</CardTitle>
          <CardDescription>
            Baseado no orçamento aprovado v{approvedQuote?.version}: {approvedQuote?.title}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label>Nome da Marca</Label>
              <Input value={brandName} onChange={e => setBrandName(e.target.value)} />
            </div>
            <div>
              <Label>Responsável</Label>
              <Input value={contactName} onChange={e => setContactName(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={contactEmail} onChange={e => setContactEmail(e.target.value)} type="email" />
            </div>
            <div>
              <Label>WhatsApp</Label>
              <Input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} />
            </div>
          </div>

          <div className="border-t pt-4">
            <Label>Plano B2B</Label>
            <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
              <SelectTrigger><SelectValue placeholder="Selecionar plano..." /></SelectTrigger>
              <SelectContent>
                {plans?.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — R$ {p.monthly_price_brl}/mês
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Preço Override (R$)</Label>
            <Input type="number" value={overridePrice} onChange={e => setOverridePrice(e.target.value)} />
            <p className="text-xs text-muted-foreground mt-1">Do orçamento aprovado. Deixe vazio para usar preço do plano.</p>
          </div>

          <div className="flex items-center gap-3 border-t pt-4">
            <Switch checked={activateNow} onCheckedChange={setActivateNow} />
            <Label>Ativar assinatura imediatamente</Label>
          </div>

          <div className="border-t pt-4 space-y-3">
            <Label className="text-sm font-semibold">Acesso ao Portal do Cliente</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Email do portal</Label>
                <Input value={portalEmail} onChange={e => setPortalEmail(e.target.value)} type="email" />
              </div>
              <div>
                <Label className="text-xs">Senha temporária</Label>
                <Input value={portalPassword} onChange={e => setPortalPassword(e.target.value)} />
              </div>
            </div>
          </div>

          <Button onClick={handleConvert} disabled={converting || !contactEmail.trim() || !selectedPlanId} className="w-full" size="lg">
            {converting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Convertendo...</> : "Converter em Cliente"}
          </Button>
        </CardContent>
      </Card>

      {/* Credentials Modal */}
      <Dialog open={showCredentials} onOpenChange={setShowCredentials}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Check className="h-5 w-5 text-green-600" /> Cliente Criado!</DialogTitle>
            <DialogDescription>Credenciais do portal do cliente</DialogDescription>
          </DialogHeader>
          {credentials && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg space-y-2">
                <div><p className="text-xs text-muted-foreground">Email</p><p className="font-mono text-sm">{credentials.email}</p></div>
                <div><p className="text-xs text-muted-foreground">Senha</p><p className="font-mono text-sm">{credentials.password}</p></div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={handleCopy}>
                  {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                  {copied ? "Copiado!" : "Copiar"}
                </Button>
                <Button className="flex-1" onClick={() => { setShowCredentials(false); navigate(`/brand-clients/${lead.related_brand_client_id || ''}`); }}>
                  Ver Cliente
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
