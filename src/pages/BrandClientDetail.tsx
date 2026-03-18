import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  ArrowLeft, 
  Building2, 
  Calendar, 
  CreditCard,
  Image,
  Video,
  Palette,
  FileImage,
  Plus,
  User,
  Mail,
  Phone,
  FileText,
  Check,
  Link as LinkIcon,
  ExternalLink,
  Search,
  Trash2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  FileSignature,
  ClipboardList,
  Handshake,
} from "lucide-react";
import { 
  useBrandClient,
  useBrandPlans,
  useCreateBrandClientUser,
  useGrantBrandCredits,
  useAddBrandCredits,
  useBrandCreditsRealtime,
  calculateDaysRemaining 
} from "@/hooks/useBrandClients";
import { useInfluencersForBrandClientLinking } from "@/hooks/useInfluencers";
import { useCrmLeadByBrandClient } from "@/hooks/useCrmLeads";
import { useAssignInfluencerToBrandClient } from "@/hooks/useAssignOwner";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BrandClientCampaignAssetsTab } from "@/components/client/BrandClientCampaignAssetsTab";
import { InfluencerPlanManager } from "@/components/admin/InfluencerPlanManager";
import { ContractsTab } from "@/components/brand-clients/ContractsTab";
import { BriefingsTab } from "@/components/brand-clients/BriefingsTab";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";

const statusColors = {
  active: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  past_due: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
  suspended: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
  grace: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300",
};

const statusLabels = {
  active: "Ativo",
  past_due: "Em Atraso",
  suspended: "Suspenso",
  grace: "Carência",
};

export default function BrandClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: client, isLoading, refetch: refetchClient } = useBrandClient(id);
  const { data: plans } = useBrandPlans();
  const createUser = useCreateBrandClientUser();
  const grantCredits = useGrantBrandCredits();
  const addCredits = useAddBrandCredits();
  useBrandCreditsRealtime(); // Auto-refresh credit balances in realtime
  const assignInfluencer = useAssignInfluencerToBrandClient();
  const { data: relatedLead } = useCrmLeadByBrandClient(id);

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userName, setUserName] = useState("");

  const [addCreditsOpen, setAddCreditsOpen] = useState(false);
  const [creditType, setCreditType] = useState<'static_post' | 'video' | 'internal_asset'>('static_post');
  const [creditAmount, setCreditAmount] = useState(1);

  // Link existing influencer modal state
  const [linkInfluencerOpen, setLinkInfluencerOpen] = useState(false);
  const [includeAssigned, setIncludeAssigned] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(null);
  
  // Delete client state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmationName, setConfirmationName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSyncingFlags, setIsSyncingFlags] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);

  // Edit credentials state
  const [editCredentialsOpen, setEditCredentialsOpen] = useState(false);
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);

  const { data: availableInfluencers, isLoading: influencersLoading } = useInfluencersForBrandClientLinking(includeAssigned);

  const daysRemaining = client?.subscription?.cycle_end 
    ? calculateDaysRemaining(client.subscription.cycle_end) 
    : null;

  // Filter influencers by search
  const filteredInfluencers = availableInfluencers?.filter(inf => {
    const search = searchFilter.toLowerCase();
    return inf.name?.toLowerCase().includes(search) || 
           inf.handle?.toLowerCase().includes(search);
  }) || [];

  const handleCreateUser = async () => {
    if (!id || !userEmail || !userPassword) return;
    
    await createUser.mutateAsync({
      brand_client_id: id,
      email: userEmail,
      password: userPassword,
      name: userName || undefined,
    });
    
    setCreateUserOpen(false);
    setUserEmail("");
    setUserPassword("");
    setUserName("");
  };

  const handleGrantCredits = async () => {
    if (!client?.subscription?.id) return;
    await grantCredits.mutateAsync(client.subscription.id);
  };

  const handleAddCredits = async () => {
    if (!id || !client?.subscription?.id) return;
    
    await addCredits.mutateAsync({
      brand_client_id: id,
      subscription_id: client.subscription.id,
      credit_type: creditType,
      amount: creditAmount,
      reason: 'admin_grant',
    });
    
    setAddCreditsOpen(false);
  };

  const handleLinkInfluencer = async () => {
    if (!id || !selectedInfluencerId) return;
    
    await assignInfluencer.mutateAsync({
      influencerId: selectedInfluencerId,
      brandClientId: id,
    });
    
    setLinkInfluencerOpen(false);
    setSelectedInfluencerId(null);
    setSearchFilter("");
    refetchClient();
  };

  const handleUpdateCredentials = async () => {
    if (!id || !client?.user_id) return;
    if (!editEmail && !editPassword) {
      toast.error("Preencha pelo menos um campo");
      return;
    }
    if (editPassword && editPassword.length < 8) {
      toast.error("Senha deve ter pelo menos 8 caracteres");
      return;
    }

    const sessionToken = getAdminSessionToken();
    if (!sessionToken) {
      toast.error("Sessão admin não encontrada");
      return;
    }

    setIsUpdatingCredentials(true);
    try {
      const { data, error } = await supabase.functions.invoke('update-brand-client-user', {
        body: {
          sessionToken,
          brand_client_id: id,
          new_email: editEmail || undefined,
          new_password: editPassword || undefined,
        }
      });

      if (error || data?.error) {
        toast.error(data?.error || "Erro ao atualizar credenciais");
      } else {
        toast.success("Credenciais atualizadas com sucesso!");
        setEditCredentialsOpen(false);
        setEditEmail("");
        setEditPassword("");
        refetchClient();
      }
    } catch (err) {
      toast.error("Erro ao atualizar credenciais");
    } finally {
      setIsUpdatingCredentials(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!id || !client) return;
    
    const sessionToken = getAdminSessionToken();
    if (!sessionToken) {
      toast.error("Sessão admin não encontrada");
      return;
    }

    setIsDeleting(true);
    try {
      const { data, error } = await supabase.functions.invoke('delete-brand-client', {
        body: {
          sessionToken,
          brand_client_id: id,
          confirmationName: confirmationName.trim(),
        },
      });

      if (error) {
        toast.error(`Erro ao deletar: ${error.message}`);
        return;
      }

      if (data?.error) {
        toast.error(`Erro: ${data.error}`);
        return;
      }

      toast.success(`Cliente "${client.name}" deletado permanentemente`);
      navigate("/brand-clients");
    } catch (err: any) {
      toast.error(`Erro: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSyncFeatureFlags = async () => {
    if (!id) return;
    setIsSyncingFlags(true);
    try {
      const defaultFlags = [
        'feature_agency_module',
        'feature_creative_bank',
        'feature_brand_guide',
        'feature_contracts',
        'feature_briefs',
      ];

      let created = 0;
      for (const flagKey of defaultFlags) {
        const { data: existing } = await supabase
          .from("brand_feature_flags")
          .select("id")
          .eq("brand_client_id", id)
          .eq("flag_key", flagKey)
          .maybeSingle();

        if (!existing) {
          await supabase
            .from("brand_feature_flags")
            .insert({ brand_client_id: id, flag_key: flagKey, enabled: false });
          created++;
        }
      }

      if (created > 0) {
        toast.success(`${created} flag(s) padrão criada(s). Nenhuma flag existente foi alterada.`);
      } else {
        toast.info("Todas as flags já estavam sincronizadas.");
      }
    } catch (err: any) {
      toast.error(`Erro ao sincronizar: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setIsSyncingFlags(false);
    }
  };

  const handleRenewSubscription = async () => {
    if (!client?.subscription?.id) return;
    setIsRenewing(true);
    try {
      const now = new Date();
      const cycleEnd = new Date(now);
      cycleEnd.setDate(cycleEnd.getDate() + 30);

      const { error } = await supabase
        .from('brand_subscriptions')
        .update({
          status: 'active' as any,
          cycle_start: now.toISOString(),
          cycle_end: cycleEnd.toISOString(),
          last_payment_at: now.toISOString(),
        })
        .eq('id', client.subscription.id);

      if (error) throw error;

      // Also update brand_client status to active
      await supabase
        .from('brand_clients')
        .update({ status: 'active' as any })
        .eq('id', id);

      toast.success("Assinatura renovada com sucesso! Novo ciclo de 30 dias iniciado.");
      refetchClient();
    } catch (err: any) {
      toast.error(`Erro ao renovar: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setIsRenewing(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!client) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-12">
          <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">Cliente não encontrado</h2>
          <Button onClick={() => navigate("/brand-clients")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const creditLabels = {
    static_post: { label: "Posts Estáticos", icon: Image },
    story: { label: "Stories", icon: FileImage },
    video: { label: "Vídeos", icon: Video },
    internal_asset: { label: "Artes Internas", icon: Palette },
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/brand-clients")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{client.name}</h1>
            <p className="text-muted-foreground">{client.contact_email}</p>
          </div>
          {relatedLead && (
            <Button variant="outline" onClick={() => navigate(`/crm/${relatedLead.id}`)}>
              <Handshake className="h-4 w-4 mr-2" /> Abrir CRM
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate(`/brand-clients/${id}/edit`)}>
            Editar
          </Button>
          <Badge className={statusColors[client.status]}>
            {statusLabels[client.status]}
          </Badge>
          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="icon">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                  Deletar Cliente Permanentemente
                </AlertDialogTitle>
                <AlertDialogDescription className="space-y-3">
                  <p>
                    Esta ação é <strong>irreversível</strong>. Serão deletados permanentemente:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    <li>Todas as assinaturas e créditos</li>
                    <li>Todas as campanhas internas e artes</li>
                    <li>O acesso do cliente ao portal (se existir)</li>
                    <li>Todos os dados associados</li>
                  </ul>
                  <p className="text-sm">
                    Os influenciadores vinculados serão <strong>desvinculados</strong>, mas não deletados.
                  </p>
                  <div className="pt-4">
                    <Label className="text-sm font-medium">
                      Digite <span className="font-bold text-foreground">"{client.name}"</span> para confirmar:
                    </Label>
                    <Input
                      value={confirmationName}
                      onChange={(e) => setConfirmationName(e.target.value)}
                      placeholder="Nome do cliente"
                      className="mt-2"
                    />
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setConfirmationName("")}>
                  Cancelar
                </AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={confirmationName.trim().toLowerCase() !== client.name.trim().toLowerCase() || isDeleting}
                  onClick={handleDeleteClient}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Deletando...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Deletar Permanentemente
                    </>
                  )}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="flex-wrap">
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="billing">Cobrança</TabsTrigger>
            <TabsTrigger value="credits">Créditos</TabsTrigger>
            <TabsTrigger value="influencer">Influenciador</TabsTrigger>
            <TabsTrigger value="campaigns">Campanhas Internas</TabsTrigger>
            <TabsTrigger value="contracts" className="gap-1.5">
              <FileSignature className="h-3.5 w-3.5" />
              Contratos
            </TabsTrigger>
            <TabsTrigger value="briefings" className="gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Briefings
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Client Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Informações do Cliente</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4">
                    <div className="flex items-center gap-3">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Razão Social</p>
                        <p className="font-medium">{client.legal_name || "-"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Responsável</p>
                        <p className="font-medium">{client.contact_name || "-"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-medium">{client.contact_email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">WhatsApp</p>
                        <p className="font-medium">{client.whatsapp || "-"}</p>
                      </div>
                    </div>
                    {client.notes && (
                      <div className="flex items-start gap-3">
                        <FileText className="h-4 w-4 text-muted-foreground mt-1" />
                        <div>
                          <p className="text-sm text-muted-foreground">Notas</p>
                          <p className="font-medium">{client.notes}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* User Access */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Acesso do Cliente</CardTitle>
                  <CardDescription>
                    Gerencie o login do cliente para acessar o painel
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {client.user_id ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-4 bg-primary/10 rounded-lg">
                        <Check className="h-5 w-5 text-primary" />
                        <div className="flex-1">
                          <p className="font-medium text-primary">Acesso criado</p>
                          <p className="text-sm text-muted-foreground">
                            {client.contact_email}
                          </p>
                        </div>
                      </div>
                      <Dialog open={editCredentialsOpen} onOpenChange={setEditCredentialsOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" className="w-full">
                            <Mail className="h-4 w-4 mr-2" />
                            Alterar Email / Senha
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Alterar Credenciais</DialogTitle>
                            <DialogDescription>
                              Deixe em branco o campo que não deseja alterar
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>Novo Email</Label>
                              <Input 
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder={client.contact_email || "novo@email.com"}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>Nova Senha</Label>
                              <Input 
                                type="password"
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                placeholder="Mínimo 8 caracteres"
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setEditCredentialsOpen(false)}>
                              Cancelar
                            </Button>
                            <Button 
                              onClick={handleUpdateCredentials}
                              disabled={(!editEmail && !editPassword) || isUpdatingCredentials}
                            >
                              {isUpdatingCredentials ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Atualizando...
                                </>
                              ) : "Salvar"}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  ) : (
                    <Dialog open={createUserOpen} onOpenChange={setCreateUserOpen}>
                      <DialogTrigger asChild>
                        <Button className="w-full">
                          <Plus className="h-4 w-4 mr-2" />
                          Criar Acesso do Cliente
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Criar Acesso</DialogTitle>
                          <DialogDescription>
                            Crie um login para o cliente acessar o painel
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label>Nome (opcional)</Label>
                            <Input 
                              value={userName}
                              onChange={(e) => setUserName(e.target.value)}
                              placeholder="Nome do usuário"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Email *</Label>
                            <Input 
                              type="email"
                              value={userEmail}
                              onChange={(e) => setUserEmail(e.target.value)}
                              placeholder="email@empresa.com"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Senha *</Label>
                            <Input 
                              type="password"
                              value={userPassword}
                              onChange={(e) => setUserPassword(e.target.value)}
                              placeholder="Senha inicial"
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setCreateUserOpen(false)}>
                            Cancelar
                          </Button>
                          <Button 
                            onClick={handleCreateUser}
                            disabled={!userEmail || !userPassword || createUser.isPending}
                          >
                            {createUser.isPending ? "Criando..." : "Criar Acesso"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Feature Flags Sync */}
            <Card>
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <p className="font-medium text-sm">Feature Flags</p>
                  <p className="text-xs text-muted-foreground">
                    Garanta que as flags padrão existem para este cliente (sem alterar flags já configuradas)
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSyncFeatureFlags}
                  disabled={isSyncingFlags}
                >
                  {isSyncingFlags ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Sincronizar Flags
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Billing Tab */}
          <TabsContent value="billing" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assinatura</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {client.subscription ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                      <div>
                        <p className="text-sm text-muted-foreground">Plano Atual</p>
                        <p className="text-xl font-bold">
                          {client.subscription.brand_plans?.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          R$ {client.subscription.brand_plans?.monthly_price_brl.toFixed(2)}/mês
                        </p>
                      </div>
                      <Badge className={statusColors[client.subscription.status]}>
                        {statusLabels[client.subscription.status]}
                      </Badge>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="p-4 border rounded-lg">
                        <Calendar className="h-5 w-5 text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">Início do Ciclo</p>
                        <p className="font-medium">
                          {new Date(client.subscription.cycle_start).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <Calendar className="h-5 w-5 text-muted-foreground mb-2" />
                        <p className="text-sm text-muted-foreground">Fim do Ciclo</p>
                        <p className="font-medium">
                          {new Date(client.subscription.cycle_end).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <div className="p-4 border rounded-lg">
                        <Calendar className="h-5 w-5 text-primary mb-2" />
                        <p className="text-sm text-muted-foreground">Dias Restantes</p>
                        <p className="text-2xl font-bold text-primary">
                          {daysRemaining ?? '-'}
                        </p>
                      </div>
                    </div>

                    {/* Admin Renewal Action */}
                    {(client.subscription.status === 'grace' || client.subscription.status === 'suspended' || (daysRemaining !== null && daysRemaining <= 0)) && (
                      <div className="p-4 border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/30 rounded-lg space-y-3">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5 text-orange-600" />
                          <p className="font-medium text-orange-800 dark:text-orange-300">
                            Assinatura em {statusLabels[client.subscription.status]} — Renovar manualmente
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Ao renovar, o status volta para <strong>Ativo</strong> e um novo ciclo de 30 dias é iniciado a partir de hoje.
                        </p>
                        <Button 
                          onClick={handleRenewSubscription}
                          disabled={isRenewing}
                          className="w-full"
                        >
                          {isRenewing ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4 mr-2" />
                          )}
                          {isRenewing ? "Renovando..." : "Renovar Assinatura (+ 30 dias)"}
                        </Button>
                      </div>
                    )}


                    <div className="pt-4 border-t">
                      <h4 className="font-medium mb-3">Link de Pagamento</h4>
                      {client.subscription.mercadopago_checkout_url ? (
                        <div className="flex items-center gap-2">
                          <Input 
                            value={client.subscription.mercadopago_checkout_url} 
                            readOnly 
                            className="flex-1"
                          />
                          <Button variant="outline" asChild>
                            <a 
                              href={client.subscription.mercadopago_checkout_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Button>
                        </div>
                      ) : (
                        <Button variant="outline" disabled>
                          <LinkIcon className="h-4 w-4 mr-2" />
                          Gerar Link Mercado Pago (em breve)
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Nenhuma assinatura ativa</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Credits Tab */}
          <TabsContent value="credits" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Créditos do Ciclo</CardTitle>
                  <CardDescription>
                    Saldo atual de créditos para geração de conteúdo
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    onClick={handleGrantCredits}
                    disabled={!client.subscription || grantCredits.isPending}
                  >
                    {grantCredits.isPending ? "Concedendo..." : "Conceder Créditos do Ciclo"}
                  </Button>
                  <Dialog open={addCreditsOpen} onOpenChange={setAddCreditsOpen}>
                    <DialogTrigger asChild>
                      <Button disabled={!client.subscription}>
                        <Plus className="h-4 w-4 mr-2" />
                        Adicionar Extras
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Adicionar Créditos Extras</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Tipo de Crédito</Label>
                          <Select 
                            value={creditType} 
                            onValueChange={(v) => setCreditType(v as typeof creditType)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="static_post">Posts Estáticos</SelectItem>
                              <SelectItem value="video">Vídeos</SelectItem>
                              <SelectItem value="internal_asset">Artes Internas</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Quantidade</Label>
                          <Input 
                            type="number" 
                            min={1}
                            value={creditAmount}
                            onChange={(e) => setCreditAmount(parseInt(e.target.value) || 1)}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setAddCreditsOpen(false)}>
                          Cancelar
                        </Button>
                        <Button 
                          onClick={handleAddCredits}
                          disabled={addCredits.isPending}
                        >
                          {addCredits.isPending ? "Adicionando..." : "Adicionar"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Current Plan Info */}
                {client.subscription?.brand_plans && (
                  <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">Plano Atual</p>
                        <p className="font-semibold">{client.subscription.brand_plans.name}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Valor mensal</p>
                      <p className="font-semibold">
                        R$ {(client.subscription.agreed_monthly_price ?? client.subscription.brand_plans.monthly_price_brl).toFixed(2)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Credit Balances */}
                <div className="grid gap-4 md:grid-cols-4">
                  {(Object.entries(creditLabels) as [keyof typeof creditLabels, typeof creditLabels.static_post][]).map(([key, { label, icon: Icon }]) => (
                    <Card key={key}>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-primary/10 rounded-lg">
                            <Icon className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">{label}</p>
                            <p className="text-2xl font-bold">
                              {client.creditBalance?.[key] ?? 0}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Influencer Tab */}
          <TabsContent value="influencer" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">Influenciadores da Marca</CardTitle>
                    <CardDescription>
                      Gerencie planos e créditos por influenciador
                    </CardDescription>
                  </div>
                  {client.influencers && client.influencers.length > 0 && (
                    <div className="flex gap-2">
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/create-virtual-influencer?brand_client_id=${id}`)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Novo
                      </Button>
                      <Dialog open={linkInfluencerOpen} onOpenChange={setLinkInfluencerOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <LinkIcon className="h-4 w-4 mr-2" />
                            Vincular
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Vincular Influenciador Existente</DialogTitle>
                            <DialogDescription>
                              Selecione um influenciador para vincular a este cliente
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            {/* Search */}
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input 
                                placeholder="Buscar por nome ou handle..."
                                value={searchFilter}
                                onChange={(e) => setSearchFilter(e.target.value)}
                                className="pl-10"
                              />
                            </div>

                            {/* Include assigned toggle */}
                            <div className="flex items-center space-x-2">
                              <Checkbox 
                                id="include_assigned"
                                checked={includeAssigned}
                                onCheckedChange={(checked) => setIncludeAssigned(checked as boolean)}
                              />
                              <Label 
                                htmlFor="include_assigned" 
                                className="text-sm font-normal cursor-pointer"
                              >
                                Mostrar todos (incluindo já vinculados)
                              </Label>
                            </div>

                            {/* Influencer List */}
                            <ScrollArea className="h-[300px] border rounded-md">
                              {influencersLoading ? (
                                <div className="p-4 space-y-2">
                                  <Skeleton className="h-16" />
                                  <Skeleton className="h-16" />
                                  <Skeleton className="h-16" />
                                </div>
                              ) : filteredInfluencers.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground">
                                  <User className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                  <p>Nenhum influenciador disponível</p>
                                </div>
                              ) : (
                                <div className="p-2 space-y-1">
                                  {filteredInfluencers.map((inf) => (
                                    <div
                                      key={inf.id}
                                      onClick={() => setSelectedInfluencerId(inf.id)}
                                      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                                        selectedInfluencerId === inf.id 
                                          ? 'bg-primary/10 border border-primary' 
                                          : 'hover:bg-muted'
                                      }`}
                                    >
                                      <InfluencerAvatar 
                                        photoUrl={inf.profile_photo_url} 
                                        name={inf.name}
                                        size="sm"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <p className="font-medium truncate">{inf.name}</p>
                                        <p className="text-sm text-muted-foreground truncate">
                                          @{inf.handle}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <NicheBadge niche={inf.niche} />
                                        {inf.language && <LanguageBadge language={inf.language} />}
                                      </div>
                                      {inf.brand_client_id && (
                                        <Badge variant="secondary" className="text-xs">
                                          Vinculado
                                        </Badge>
                                      )}
                                      {selectedInfluencerId === inf.id && (
                                        <Check className="h-4 w-4 text-primary flex-shrink-0" />
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </ScrollArea>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setLinkInfluencerOpen(false)}>
                              Cancelar
                            </Button>
                            <Button 
                              onClick={handleLinkInfluencer}
                              disabled={!selectedInfluencerId || assignInfluencer.isPending}
                            >
                              {assignInfluencer.isPending ? "Vinculando..." : "Vincular"}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {client.influencers && client.influencers.length > 0 ? (
                  <div className="space-y-4">
                    {client.influencers.map((inf) => (
                      <InfluencerPlanManager
                        key={inf.id}
                        influencer={inf}
                        brandClientId={id!}
                        onUpdate={() => refetchClient()}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-muted-foreground">
                      Nenhum influenciador vinculado a este cliente.
                    </p>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => navigate(`/create-virtual-influencer?brand_client_id=${id}`)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Criar Influenciador
                      </Button>
                      <Dialog open={linkInfluencerOpen} onOpenChange={setLinkInfluencerOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline">
                            <LinkIcon className="h-4 w-4 mr-2" />
                            Vincular Existente
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Vincular Influenciador Existente</DialogTitle>
                            <DialogDescription>
                              Selecione um influenciador para vincular a este cliente
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input 
                                placeholder="Buscar por nome ou handle..."
                                value={searchFilter}
                                onChange={(e) => setSearchFilter(e.target.value)}
                                className="pl-10"
                              />
                            </div>
                            <div className="flex items-center space-x-2">
                              <Checkbox 
                                id="include_assigned_empty"
                                checked={includeAssigned}
                                onCheckedChange={(checked) => setIncludeAssigned(checked as boolean)}
                              />
                              <Label 
                                htmlFor="include_assigned_empty" 
                                className="text-sm font-normal cursor-pointer"
                              >
                                Mostrar todos
                              </Label>
                            </div>
                            <ScrollArea className="h-[300px] border rounded-md">
                              {influencersLoading ? (
                                <div className="p-4 space-y-2">
                                  <Skeleton className="h-16" />
                                </div>
                              ) : filteredInfluencers.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground">
                                  <User className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                  <p>Nenhum influenciador disponível</p>
                                </div>
                              ) : (
                                <div className="p-2 space-y-1">
                                  {filteredInfluencers.map((inf) => (
                                    <div
                                      key={inf.id}
                                      onClick={() => setSelectedInfluencerId(inf.id)}
                                      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                                        selectedInfluencerId === inf.id 
                                          ? 'bg-primary/10 border border-primary' 
                                          : 'hover:bg-muted'
                                      }`}
                                    >
                                      <InfluencerAvatar 
                                        photoUrl={inf.profile_photo_url} 
                                        name={inf.name}
                                        size="sm"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <p className="font-medium truncate">{inf.name}</p>
                                        <p className="text-sm text-muted-foreground truncate">
                                          @{inf.handle}
                                        </p>
                                      </div>
                                      {selectedInfluencerId === inf.id && (
                                        <Check className="h-4 w-4 text-primary flex-shrink-0" />
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </ScrollArea>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setLinkInfluencerOpen(false)}>
                              Cancelar
                            </Button>
                            <Button 
                              onClick={handleLinkInfluencer}
                              disabled={!selectedInfluencerId || assignInfluencer.isPending}
                            >
                              {assignInfluencer.isPending ? "Vinculando..." : "Vincular"}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Campaigns Tab */}
          <TabsContent value="campaigns" className="space-y-6">
            <BrandClientCampaignAssetsTab brandClientId={id!} />
          </TabsContent>

          {/* Contracts Tab */}
          <TabsContent value="contracts" className="space-y-6">
            <ContractsTab selectedClientId={id!} />
          </TabsContent>

          {/* Briefings Tab */}
          <TabsContent value="briefings" className="space-y-6">
            <BriefingsTab selectedClientId={id!} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
