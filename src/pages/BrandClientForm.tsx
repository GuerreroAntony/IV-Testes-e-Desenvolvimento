import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Building2, Loader2, KeyRound, Copy, Check, Eye, EyeOff, HelpCircle, Upload, X, ImageIcon } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  useBrandPlans,
  useBrandClient,
  useCreateBrandClient,
  useUpdateBrandClient
} from "@/hooks/useBrandClients";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export default function BrandClientForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = !!id;
  
  const { data: plans, isLoading: plansLoading } = useBrandPlans();
  const { data: existingClient, isLoading: clientLoading } = useBrandClient(id);
  const createClient = useCreateBrandClient();
  const updateClient = useUpdateBrandClient();

  const [formData, setFormData] = useState({
    name: "",
    legal_name: "",
    contact_name: "",
    contact_email: "",
    whatsapp: "",
    notes: "",
    plan_id: "",
    renew_day_of_month: 1,
    extra_internal_assets: 0,
    // Price override fields
    agreed_monthly_price: "",
    commercial_notes: "",
  });

  // Access credentials state
  const [createAccess, setCreateAccess] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // Credentials modal state
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  
  // Logo upload state
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  // Populate form when editing
  useEffect(() => {
    if (existingClient && isEditing) {
      setFormData({
        name: existingClient.name || "",
        legal_name: existingClient.legal_name || "",
        contact_name: existingClient.contact_name || "",
        contact_email: existingClient.contact_email || "",
        whatsapp: existingClient.whatsapp || "",
        notes: existingClient.notes || "",
        plan_id: existingClient.subscription?.plan_id || "",
        renew_day_of_month: existingClient.subscription?.renew_day_of_month || 1,
        extra_internal_assets: existingClient.subscription?.extra_internal_assets || 0,
        agreed_monthly_price: existingClient.subscription?.agreed_monthly_price?.toString() || "",
        commercial_notes: existingClient.subscription?.commercial_notes || "",
      });
      
      // Set existing logo for preview
      if (existingClient.logo_url) {
        setLogoPreview(existingClient.logo_url);
      }
    }
  }, [existingClient, isEditing]);

  const validatePassword = (pwd: string): string => {
    if (pwd.length < 10) return "Mínimo de 10 caracteres";
    if (!/[a-zA-Z]/.test(pwd)) return "Deve conter letras";
    if (!/[0-9]/.test(pwd)) return "Deve conter números";
    return "";
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (value) {
      setPasswordError(validatePassword(value));
    } else {
      setPasswordError("");
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCredentials) return;
    const text = `Email: ${createdCredentials.email}\nSenha: ${createdCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Credenciais copiadas!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Por favor, selecione uma imagem');
        return;
      }
      
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('A imagem deve ter no máximo 5MB');
        return;
      }
      
      setLogoFile(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile) return logoPreview; // Return existing URL if no new file
    
    setIsUploadingLogo(true);
    try {
      const fileExt = logoFile.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const filePath = `logos/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('client-logos')
        .upload(filePath, logoFile);
      
      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast.error('Erro ao fazer upload do logotipo');
        return null;
      }
      
      const { data: { publicUrl } } = supabase.storage
        .from('client-logos')
        .getPublicUrl(filePath);
      
      return publicUrl;
    } catch (error) {
      console.error('Logo upload failed:', error);
      toast.error('Erro ao fazer upload do logotipo');
      return null;
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check for duplicate email when creating new client
    if (!isEditing) {
      const { data: existingByEmail } = await supabase
        .from("brand_clients")
        .select("id, name")
        .eq("contact_email", formData.contact_email.trim().toLowerCase())
        .maybeSingle();
      
      if (existingByEmail) {
        toast.error(`Já existe um cliente com este email: ${existingByEmail.name}`);
        return;
      }
    }

    // Validate password if creating access
    if (!isEditing && createAccess) {
      const pwdError = validatePassword(password);
      if (pwdError) {
        setPasswordError(pwdError);
        toast.error("Corrija a senha antes de continuar");
        return;
      }
      if (password !== confirmPassword) {
        toast.error("As senhas não coincidem");
        return;
      }
    }

    // Upload logo if changed
    const logoUrl = await uploadLogo();

    if (isEditing && id) {
      const agreedPrice = formData.agreed_monthly_price 
        ? parseFloat(formData.agreed_monthly_price) 
        : null;

      // Update client info
      await updateClient.mutateAsync({
        id,
        name: formData.name,
        legal_name: formData.legal_name || null,
        contact_name: formData.contact_name || null,
        contact_email: formData.contact_email,
        whatsapp: formData.whatsapp || null,
        notes: formData.notes || null,
        logo_url: logoUrl,
      });

      // Update or create subscription
      if (existingClient?.subscription?.id) {
        const { error: subError } = await supabase
          .from("brand_subscriptions")
          .update({
            plan_id: formData.plan_id,
            renew_day_of_month: formData.renew_day_of_month,
            extra_internal_assets: formData.extra_internal_assets,
            agreed_monthly_price: agreedPrice,
            commercial_notes: formData.commercial_notes || null,
          })
          .eq("id", existingClient.subscription.id);

        if (subError) {
          toast.error(`Erro ao atualizar assinatura: ${subError.message}`);
        }
      } else if (formData.plan_id) {
        // No subscription exists yet — create one
        const cycleStart = new Date();
        const cycleEnd = new Date();
        cycleEnd.setDate(cycleEnd.getDate() + 30);

        const { data: plan } = await supabase
          .from("brand_plans")
          .select("campaign_revenue_share_percent, included_static_posts, included_videos, included_internal_campaign_assets")
          .eq("id", formData.plan_id)
          .single();

        const { data: newSub, error: subError } = await supabase
          .from("brand_subscriptions")
          .insert({
            brand_client_id: id,
            plan_id: formData.plan_id,
            cycle_start: cycleStart.toISOString().split('T')[0],
            cycle_end: cycleEnd.toISOString().split('T')[0],
            renew_day_of_month: formData.renew_day_of_month || 1,
            extra_internal_assets: formData.extra_internal_assets || 0,
            agreed_monthly_price: agreedPrice,
            revenue_share_percent: (plan as any)?.campaign_revenue_share_percent ?? 40,
            commercial_notes: formData.commercial_notes || null,
            is_legacy: false,
          })
          .select("id")
          .single();

        if (subError) {
          toast.error(`Erro ao criar assinatura: ${subError.message}`);
        } else {
          toast.success("Assinatura criada com sucesso!");
          
          // Provision initial credits
          if (newSub && plan) {
            const cycleKey = `${cycleStart.getFullYear()}-${String(cycleStart.getMonth() + 1).padStart(2, '0')}`;
            const creditsToGrant = [
              { brand_client_id: id, subscription_id: newSub.id, cycle_key: cycleKey, credit_type: 'static_post' as const, delta: (plan as any).included_static_posts || 0, reason: 'cycle_grant' },
              { brand_client_id: id, subscription_id: newSub.id, cycle_key: cycleKey, credit_type: 'video' as const, delta: (plan as any).included_videos || 0, reason: 'cycle_grant' },
              { brand_client_id: id, subscription_id: newSub.id, cycle_key: cycleKey, credit_type: 'internal_asset' as const, delta: ((plan as any).included_internal_campaign_assets || 0) + (formData.extra_internal_assets || 0), reason: 'cycle_grant' },
            ].filter(c => c.delta > 0);
            if (creditsToGrant.length > 0) {
              await supabase.from("brand_credits_ledger").insert(creditsToGrant);
            }
          }
        }
      }

      navigate(`/brand-clients/${id}`);
    } else {
      // Create client first
      const agreedPrice = formData.agreed_monthly_price 
        ? parseFloat(formData.agreed_monthly_price) 
        : null;
        
      const result = await createClient.mutateAsync({
        name: formData.name,
        legal_name: formData.legal_name || undefined,
        contact_name: formData.contact_name || undefined,
        contact_email: formData.contact_email,
        whatsapp: formData.whatsapp || undefined,
        notes: formData.notes || undefined,
        plan_id: formData.plan_id,
        renew_day_of_month: formData.renew_day_of_month,
        extra_internal_assets: formData.extra_internal_assets,
        agreed_monthly_price: agreedPrice,
        commercial_notes: formData.commercial_notes || undefined,
        logo_url: logoUrl,
      });

      // Create user access if requested
      if (createAccess && result.id) {
        try {
          const sessionToken = getAdminSessionToken();
          if (!sessionToken) {
            toast.error("Sessão admin não encontrada. Faça login novamente.");
            navigate(`/brand-clients/${result.id}`);
            return;
          }

          const { data, error } = await supabase.functions.invoke('create-brand-client-user', {
            body: {
              sessionToken,
              brand_client_id: result.id,
              email: formData.contact_email,
              password: password,
              name: formData.contact_name || formData.name,
            },
          });

          if (error) {
            console.error('Error creating user:', error);
            toast.error(`Cliente criado, mas erro ao criar acesso: ${error.message}`);
            navigate(`/brand-clients/${result.id}`);
            return;
          }

          if (data?.error) {
            toast.error(`Cliente criado, mas erro ao criar acesso: ${data.error}`);
            navigate(`/brand-clients/${result.id}`);
            return;
          }

          // Show credentials modal
          setCreatedCredentials({
            email: formData.contact_email,
            password: password,
          });
          setShowCredentialsModal(true);

        } catch (err: any) {
          console.error('Error creating user access:', err);
          toast.error(`Cliente criado, mas erro ao criar acesso: ${err.message || 'Erro desconhecido'}`);
          navigate(`/brand-clients/${result.id}`);
        }
      } else {
        toast.warning("Cliente criado sem acesso de login");
        navigate(`/brand-clients/${result.id}`);
      }
    }
  };

  const handleCloseCredentialsModal = () => {
    setShowCredentialsModal(false);
    setCreatedCredentials(null);
    navigate("/brand-clients");
  };

  const isLoading = plansLoading || (isEditing && clientLoading);
  const isPending = createClient.isPending || updateClient.isPending;

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6 max-w-2xl">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-[600px] w-full" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/brand-clients")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {isEditing ? "Editar Cliente" : "Novo Cliente"}
            </h1>
            <p className="text-muted-foreground">
              {isEditing ? "Atualize as informações do cliente" : "Cadastre um novo cliente B2B"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Informações do Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome da Marca *</Label>
                  <Input 
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Nome fantasia"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="legal_name">Razão Social</Label>
                  <Input 
                    id="legal_name"
                    value={formData.legal_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, legal_name: e.target.value }))}
                    placeholder="Razão social da empresa"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="contact_name">Nome do Responsável</Label>
                  <Input 
                    id="contact_name"
                    value={formData.contact_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, contact_name: e.target.value }))}
                    placeholder="Nome do contato"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact_email">Email *</Label>
                  <Input 
                    id="contact_email"
                    type="email"
                    value={formData.contact_email}
                    onChange={(e) => setFormData(prev => ({ ...prev, contact_email: e.target.value }))}
                    placeholder="email@empresa.com"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input 
                  id="whatsapp"
                  value={formData.whatsapp}
                  onChange={(e) => setFormData(prev => ({ ...prev, whatsapp: e.target.value }))}
                  placeholder="+55 11 99999-9999"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notas</Label>
                <Textarea 
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Observações sobre o cliente..."
                  rows={3}
                />
              </div>

              {/* Logo Upload */}
              <div className="space-y-2">
                <Label>Logotipo da Empresa</Label>
                <div className="flex items-start gap-4">
                  {logoPreview ? (
                    <div className="relative">
                      <img 
                        src={logoPreview} 
                        alt="Logo preview" 
                        className="h-24 w-24 object-contain rounded-lg border bg-white p-2"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute -top-2 -right-2 h-6 w-6"
                        onClick={removeLogo}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-24 w-24 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                      <ImageIcon className="h-8 w-8 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground">Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        className="hidden"
                      />
                    </label>
                  )}
                  <div className="flex-1 text-sm text-muted-foreground">
                    <p>Formatos aceitos: PNG, JPG, SVG, WebP</p>
                    <p>Tamanho máximo: 5MB</p>
                    <p className="mt-1 text-xs">O logotipo aparecerá no portal do cliente e nas listagens.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Plan Selection */}
          <Card>
              <CardHeader>
                <CardTitle className="text-lg">Plano e Cobrança</CardTitle>
                <CardDescription>
                  Selecione o plano base e configure valores personalizados se necessário
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Plano Base *</Label>
                  <Select 
                    value={formData.plan_id} 
                    onValueChange={(v) => setFormData(prev => ({ ...prev, plan_id: v }))}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione um plano" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Group by tier */}
                      {['starter', 'growth', 'pro'].map(tier => {
                        const tierPlans = plans?.filter(p => (p as any).tier === tier);
                        if (!tierPlans?.length) return null;
                        return (
                          <div key={tier}>
                            <div className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase bg-muted">
                              {tier === 'starter' ? '🚀 Starter' : tier === 'growth' ? '📈 Growth' : '⭐ Pro'}
                            </div>
                            {tierPlans.map(plan => (
                              <SelectItem key={plan.id} value={plan.id}>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{plan.name}</span>
                                  <span className="text-muted-foreground">
                                    – R$ {plan.monthly_price_brl.toFixed(0)}/mês
                                  </span>
                                  <span className="text-xs text-primary">
                                    ({(plan as any).campaign_revenue_share_percent || 40}% share)
                                  </span>
                                </div>
                              </SelectItem>
                            ))}
                          </div>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                {formData.plan_id && (
                  <div className="p-4 bg-muted rounded-lg">
                    {(() => {
                      const plan = plans?.find(p => p.id === formData.plan_id);
                      if (!plan) return null;
                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="font-medium">{plan.name}</p>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded inline-flex items-center gap-1 cursor-help">
                                    {(plan as any).campaign_revenue_share_percent || 40}% revenue share
                                    <HelpCircle className="h-3 w-3" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs text-left">
                                  <p className="text-sm">
                                    <strong>Aplicável apenas em campanhas de terceiros.</strong>
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-1">
                                    Quando o influenciador participar de campanhas pagas de outras marcas (collabs), 
                                    o cliente recebe este percentual do valor líquido. Campanhas internas não geram repasse.
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          <p className="text-sm text-muted-foreground">{plan.description}</p>
                          <div className="flex flex-wrap gap-4 text-sm pt-2">
                            {plan.included_static_posts > 0 && (
                              <span>📸 {plan.included_static_posts} posts/mês</span>
                            )}
                            {(plan as any).monthly_stories > 0 && (
                              <span>📱 {(plan as any).monthly_stories} stories/mês</span>
                            )}
                            {plan.included_videos > 0 && (
                              <span>🎬 {plan.included_videos} vídeos/mês</span>
                            )}
                            <span>🎨 {formData.extra_internal_assets} artes internas</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Price Override Section */}
                <div className="border-t pt-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <Label className="text-sm font-medium">Valor Negociado (opcional)</Label>
                    <span className="text-xs text-muted-foreground">
                      Deixe vazio para usar o preço do plano
                    </span>
                  </div>
                  
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="agreed_price">Valor Mensal Acordado (R$)</Label>
                      <Input 
                        id="agreed_price"
                        type="number"
                        step="0.01"
                        min={0}
                        value={formData.agreed_monthly_price}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          agreed_monthly_price: e.target.value 
                        }))}
                        placeholder="Ex: 1500.00"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="renew_day">Dia de Renovação</Label>
                      <Select 
                        value={String(formData.renew_day_of_month)} 
                        onValueChange={(v) => setFormData(prev => ({ ...prev, renew_day_of_month: parseInt(v) }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                            <SelectItem key={day} value={String(day)}>
                              Dia {day}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="commercial_notes">Observações Comerciais</Label>
                    <Textarea 
                      id="commercial_notes"
                      value={formData.commercial_notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, commercial_notes: e.target.value }))}
                      placeholder="Ex: Desconto por volume, parceria especial, projeto piloto..."
                      rows={2}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="extra_assets">Artes Internas Extras</Label>
                    <Input 
                      id="extra_assets"
                      type="number"
                      min={0}
                      value={formData.extra_internal_assets}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        extra_internal_assets: parseInt(e.target.value) || 0 
                      }))}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

          {/* Access Credentials (only for new clients) */}
          {!isEditing && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <KeyRound className="h-5 w-5" />
                  Acesso do Cliente
                </CardTitle>
                <CardDescription>
                  Crie as credenciais de login para o portal do cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="create_access"
                    checked={createAccess}
                    onCheckedChange={(checked) => setCreateAccess(checked as boolean)}
                  />
                  <Label 
                    htmlFor="create_access" 
                    className="text-sm font-normal cursor-pointer"
                  >
                    Criar acesso agora
                  </Label>
                </div>

                {createAccess && (
                  <div className="space-y-4 pt-2">
                    <div className="p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground">
                      O login será o email: <strong>{formData.contact_email || "(preencha o email acima)"}</strong>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="password">Senha inicial *</Label>
                        <div className="relative">
                          <Input 
                            id="password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => handlePasswordChange(e.target.value)}
                            placeholder="Mínimo 10 caracteres"
                            className={passwordError ? "border-destructive" : ""}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                        {passwordError && (
                          <p className="text-xs text-destructive">{passwordError}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm_password">Confirmar senha *</Label>
                        <Input 
                          id="confirm_password"
                          type={showPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repita a senha"
                          className={confirmPassword && password !== confirmPassword ? "border-destructive" : ""}
                        />
                        {confirmPassword && password !== confirmPassword && (
                          <p className="text-xs text-destructive">As senhas não coincidem</p>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Requisitos: mínimo 10 caracteres, deve conter letras e números.
                    </p>
                  </div>
                )}

                {!createAccess && (
                  <div className="p-3 bg-muted border rounded-lg text-sm text-muted-foreground">
                    ⚠️ O cliente será criado sem acesso ao portal. Você poderá criar o acesso depois.
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => navigate("/brand-clients")}
            >
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={isPending || (!isEditing && !formData.plan_id) || (!isEditing && createAccess && (!!passwordError || password !== confirmPassword || !password))}
            >
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isEditing ? "Salvar Alterações" : "Criar Cliente"}
            </Button>
          </div>
        </form>

        {/* Credentials Modal */}
        <Dialog open={showCredentialsModal} onOpenChange={setShowCredentialsModal}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-primary" />
                Credenciais do Cliente
              </DialogTitle>
              <DialogDescription>
                Guarde estas credenciais com segurança. A senha não será exibida novamente.
              </DialogDescription>
            </DialogHeader>
            
            {createdCredentials && (
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg space-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Email</Label>
                    <p className="font-mono text-sm">{createdCredentials.email}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Senha</Label>
                    <p className="font-mono text-sm">{createdCredentials.password}</p>
                  </div>
                </div>

                <div className="p-3 bg-muted border rounded-lg text-sm text-muted-foreground">
                  ⚠️ Envie estas credenciais ao cliente de forma segura.
                </div>

                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={handleCopyCredentials}
                  >
                    {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                    {copied ? "Copiado!" : "Copiar"}
                  </Button>
                  <Button className="flex-1" onClick={handleCloseCredentialsModal}>
                    Concluir
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
