import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target, Plus, Loader2, Sparkles, Check, Users, Eye, Filter, Languages, Clock, Building2, HelpCircle, AlertTriangle, Calendar, FileText, Video, MessageSquare, FlaskConical, ZoomIn, Pencil, Trash2, ImageOff } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCampaigns, useCreateCampaign, useGenerateCampaign, useApproveCampaign, useUpdateCampaign, useDeleteCampaign, useCampaignFirstImages } from "@/hooks/useCampaigns";
import { useCreateB2CCampaign, useGenerateB2CCampaign } from "@/hooks/useB2CCampaigns";
import { useInfluencers } from "@/hooks/useInfluencers";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/LanguageContext";
import { getActiveNiches, getNicheLabel } from "@/lib/niches";
import { toast } from "sonner";
import { BrandAssetUpload } from "@/components/campaign/BrandAssetUpload";
import { B2CCampaignForm, B2CCampaignFormData } from "@/components/campaign/B2CCampaignForm";
import { InfluencerMetricsDisplay } from "@/components/metrics/InfluencerMetricsDisplay";
import { validateB2CContent } from "@/lib/contentValidation";
import { OwnerAssignmentPopover } from "@/components/admin/OwnerAssignmentPopover";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Import demo campaign images for thumbnails
import pizzahutImage from "@/assets/demo-campaigns/pizzahut-luca.png";
import krispykremeImage from "@/assets/demo-campaigns/krispykreme-ana.png";
import morumbiImage from "@/assets/demo-campaigns/morumbi-sofia.png";
import volkswagenImage from "@/assets/demo-campaigns/volkswagen-daniel.png";
import gatoradeImage from "@/assets/demo-campaigns/gatorade-leo.png";

// Map demo campaign IDs to their imported images
const DEMO_CAMPAIGN_IMAGES: Record<string, string> = {
  "a0000001-0001-4000-8000-000000000001": pizzahutImage,
  "a0000001-0002-4000-8000-000000000002": krispykremeImage,
  "a0000001-0003-4000-8000-000000000003": morumbiImage,
  "a0000001-0004-4000-8000-000000000004": volkswagenImage,
  "a0000001-0005-4000-8000-000000000005": gatoradeImage,
};

const Campaigns = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const activeNiches = getActiveNiches();
  
  const { data: campaigns, isLoading } = useCampaigns();
  const { data: influencers } = useInfluencers();
  const createCampaign = useCreateCampaign();
  const createB2CCampaign = useCreateB2CCampaign();
  const generateCampaign = useGenerateCampaign();
  const approveCampaign = useApproveCampaign();
  const updateCampaign = useUpdateCampaign();
  const deleteCampaign = useDeleteCampaign();
  
  // Get campaign IDs for fetching first images
  const campaignIds = campaigns?.map(c => c.id) || [];
  const { data: campaignImages } = useCampaignFirstImages(campaignIds);
  
  const [open, setOpen] = useState(false);
  const [campaignMode, setCampaignMode] = useState<"internal" | "b2c">("internal");
  const [nicheFilter, setNicheFilter] = useState<string>("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [b2cValidationErrors, setB2cValidationErrors] = useState<string[]>([]);
  
  // Edit/Delete state
  const [editingCampaign, setEditingCampaign] = useState<{ id: string; name: string } | null>(null);
  const [deletingCampaignId, setDeletingCampaignId] = useState<string | null>(null);
  
  // B2C form state
  const [b2cForm, setB2cForm] = useState<B2CCampaignFormData>({
    companyDescription: "",
    companyImages: [],
    externalLinks: [],
    campaignPrompt: "",
  });
  const [b2cName, setB2cName] = useState("");
  const [b2cInfluencerIds, setB2cInfluencerIds] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "",
    brand_type: "unknown" as "known" | "unknown",
    brand_name: "",
    brand_description: "",
    brand_segment: "",
    target_audience: "",
    brand_differentials: "",
    brand_tone: "",
    brand_keywords: "",
    brand_website: "",
    brand_logo_url: null as string | null,
    brand_product_images: [] as string[],
    campaign_prompt: "",
    objective: "",
    cta: "",
    do_not_say: "",
    strategic_notes: "",
    use_influencer_in_art: true,
    use_influencer_name_in_text: true,
    language: "pt-BR",
    start_date: "",
    end_date: "",
    influencer_ids: [] as string[],
    // Cadence fields
    posts_per_influencer: 1,
    reels_per_influencer: 1,
    stories_enabled: true,
    stories_per_influencer: 2,
    publish_frequency: "campaign_period" as "daily" | "alternate" | "specific_days" | "campaign_period",
    publish_days: [] as string[],
  });

  const filteredInfluencers = influencers?.filter(inf => {
    if (nicheFilter !== "all" && inf.niche !== nicheFilter) return false;
    if (languageFilter !== "all" && inf.language !== languageFilter) return false;
    if (statusFilter !== "all" && inf.status.toLowerCase() !== statusFilter) return false;
    return true;
  });

  const handleSubmit = async () => {
    // Handle B2C campaign creation
    if (campaignMode === "b2c") {
      if (!b2cName || !b2cForm.companyDescription || !b2cForm.campaignPrompt) {
        toast.error(isPtBr ? "Preencha todos os campos obrigatórios" : "Fill all required fields");
        return;
      }
      
      // Validate content
      const validation = validateB2CContent(b2cForm.companyDescription, b2cForm.campaignPrompt);
      if (!validation.isValid) {
        setB2cValidationErrors(validation.errors);
        toast.error(isPtBr ? "Conteúdo bloqueado - verifique os erros" : "Content blocked - check errors");
        return;
      }

      await createB2CCampaign.mutateAsync({
        name: b2cName,
        companyDescription: b2cForm.companyDescription,
        companyImages: b2cForm.companyImages,
        externalLinks: b2cForm.externalLinks,
        campaignPrompt: b2cForm.campaignPrompt,
        influencerIds: b2cInfluencerIds,
      });

      // Reset B2C form
      setB2cName("");
      setB2cForm({ companyDescription: "", companyImages: [], externalLinks: [], campaignPrompt: "" });
      setB2cInfluencerIds([]);
      setOpen(false);
      return;
    }

    // Only campaign name and briefing are required - AI will extract the rest
    if (!form.name || !form.campaign_prompt) {
      toast.error(isPtBr 
        ? "Nome da campanha e briefing são obrigatórios" 
        : "Campaign name and briefing are required");
      return;
    }

    await createCampaign.mutateAsync({
      name: form.name,
      brand_type: form.brand_type,
      brand_name: form.brand_name,
      brand_description: form.brand_description,
      brand_segment: form.brand_segment || undefined,
      target_audience: form.target_audience || undefined,
      brand_differentials: form.brand_differentials || undefined,
      brand_tone: form.brand_tone || undefined,
      brand_keywords: form.brand_keywords || undefined,
      brand_website: form.brand_website || undefined,
      brand_logo_url: form.brand_logo_url,
      brand_product_images: form.brand_product_images.length > 0 ? form.brand_product_images : undefined,
      campaign_prompt: form.campaign_prompt || undefined,
      objective: form.objective || undefined,
      cta: form.cta || undefined,
      do_not_say: form.do_not_say || undefined,
      strategic_notes: form.strategic_notes || undefined,
      use_influencer_in_art: form.use_influencer_in_art,
      use_influencer_name_in_text: form.use_influencer_name_in_text,
      language: form.language,
      start_date: form.start_date || undefined,
      end_date: form.end_date || undefined,
      influencer_ids: form.influencer_ids.length > 0 ? form.influencer_ids : undefined,
      // Cadence
      posts_per_influencer: form.posts_per_influencer,
      reels_per_influencer: form.reels_per_influencer,
      stories_enabled: form.stories_enabled,
      stories_per_influencer: form.stories_per_influencer,
      publish_frequency: form.publish_frequency,
      publish_days: form.publish_days.length > 0 ? form.publish_days : undefined,
    });

    setForm({
      name: "",
      brand_type: "unknown",
      brand_name: "",
      brand_description: "",
      brand_segment: "",
      target_audience: "",
      brand_differentials: "",
      brand_tone: "",
      brand_keywords: "",
      brand_website: "",
      brand_logo_url: null,
      brand_product_images: [],
      campaign_prompt: "",
      objective: "",
      cta: "",
      do_not_say: "",
      strategic_notes: "",
      use_influencer_in_art: true,
      use_influencer_name_in_text: true,
      language: "pt-BR",
      start_date: "",
      end_date: "",
      influencer_ids: [],
      posts_per_influencer: 1,
      reels_per_influencer: 1,
      stories_enabled: true,
      stories_per_influencer: 2,
      publish_frequency: "campaign_period",
      publish_days: [],
    });
    setOpen(false);
  };

  const toggleInfluencer = (id: string) => {
    setForm(f => ({
      ...f,
      influencer_ids: f.influencer_ids.includes(id)
        ? f.influencer_ids.filter(i => i !== id)
        : [...f.influencer_ids, id],
    }));
  };

  const selectAllInfluencers = () => {
    const allIds = filteredInfluencers?.map(inf => inf.id) || [];
    setForm(f => ({ ...f, influencer_ids: allIds }));
  };

  const deselectAllInfluencers = () => {
    setForm(f => ({ ...f, influencer_ids: [] }));
  };

  const handleGenerate = async (campaignId: string) => {
    await generateCampaign.mutateAsync(campaignId);
  };

  const handleApprove = async (campaignId: string) => {
    await approveCampaign.mutateAsync({ campaignId });
  };

  const handleSaveName = async () => {
    if (!editingCampaign) return;
    await updateCampaign.mutateAsync({ id: editingCampaign.id, name: editingCampaign.name });
    setEditingCampaign(null);
  };

  const handleDelete = async () => {
    if (!deletingCampaignId) return;
    await deleteCampaign.mutateAsync(deletingCampaignId);
    setDeletingCampaignId(null);
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'draft': return 'secondary';
      case 'generated': return 'warning';
      case 'active': return 'success';
      case 'running': return 'success';
      case 'completed': return 'muted';
      case 'paused': return 'destructive';
      default: return 'secondary';
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Target className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {isPtBr ? "Campanhas" : "Campaigns"}
              </h1>
              <p className="text-muted-foreground text-sm">
                {isPtBr 
                  ? "Crie e gerencie campanhas de marketing com Nossa IA" 
                  : "Create and manage AI-powered marketing campaigns"}
              </p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                {isPtBr ? "Nova Campanha" : "New Campaign"}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{isPtBr ? "Criar Campanha" : "Create Campaign"}</DialogTitle>
                <DialogDescription>
                  {isPtBr 
                    ? "Descreva a campanha e selecione os influenciadores" 
                    : "Describe the campaign and select influencers"}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6 py-4">
                {/* Campaign Info */}
                <div className="space-y-2">
                  <Label>{isPtBr ? "Nome da Campanha *" : "Campaign Name *"}</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder={isPtBr ? "Black Friday 2024" : "Summer Sale 2024"}
                  />
                </div>

                {/* Campaign Briefing - PRIMARY AND REQUIRED */}
                <div className="space-y-3 p-4 rounded-lg border-2 border-primary/30 bg-gradient-to-br from-primary/10 to-transparent">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <Sparkles className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-semibold flex items-center gap-2">
                        {isPtBr ? "Briefing da Campanha" : "Campaign Briefing"}
                        <Badge variant="default" className="text-xs">
                          {isPtBr ? "Obrigatório" : "Required"}
                        </Badge>
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {isPtBr 
                          ? "Descreva a campanha em texto livre. A IA extrairá automaticamente as informações necessárias." 
                          : "Describe the campaign in free text. AI will automatically extract needed information."}
                      </p>
                    </div>
                  </div>
                  <Textarea
                    value={form.campaign_prompt}
                    onChange={(e) => setForm(f => ({ ...f, campaign_prompt: e.target.value }))}
                    placeholder={isPtBr 
                      ? "Exemplo: Campanha para a Padaria da Ana, uma padaria artesanal no centro de SP que usa fermento natural e receitas da avó. Queremos promover o novo pão de fermentação longa para mulheres que buscam alimentação saudável e autêntica. Tom acolhedor e caseiro, foco em qualidade e tradição familiar." 
                      : "Example: Campaign for Ana's Bakery, an artisan bakery in downtown that uses natural yeast and grandmother's recipes. We want to promote the new long-fermentation bread for women seeking healthy, authentic food. Warm and homey tone, focus on quality and family tradition."}
                    rows={5}
                    className="text-sm"
                  />
                  <p className="text-xs text-muted-foreground italic">
                    {isPtBr 
                      ? "💡 Quanto mais detalhes você fornecer no briefing, melhor será a campanha gerada pela IA." 
                      : "💡 The more details you provide in the briefing, the better the AI-generated campaign will be."}
                  </p>
                </div>

                {/* Brand Context Section - OPTIONAL */}
                <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold">
                          {isPtBr ? "Contexto Adicional" : "Additional Context"}
                        </h4>
                        <Badge variant="outline" className="text-xs">
                          {isPtBr ? "Opcional" : "Optional"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {isPtBr 
                          ? "Campos opcionais para enriquecer o contexto. A IA pode extrair do briefing." 
                          : "Optional fields to enrich context. AI can extract from briefing."}
                      </p>
                    </div>
                  </div>

                  {/* Brand Type Selection */}
                  <div className="space-y-2 p-3 rounded-lg bg-background/50 border">
                    <div className="flex items-center gap-2">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Tipo de Marca" : "Brand Type"}</Label>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <HelpCircle className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p>
                              {isPtBr 
                                ? "Marcas conhecidas: a IA pode usar conhecimento geral complementar. Marcas desconhecidas: a IA usa APENAS as informações fornecidas." 
                                : "Known brands: AI can use supplementary general knowledge. Unknown brands: AI uses ONLY the provided information."}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <RadioGroup 
                      value={form.brand_type} 
                      onValueChange={(v: "known" | "unknown") => setForm(f => ({ ...f, brand_type: v }))}
                      className="flex gap-4"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="known" id="brand-known" />
                        <Label htmlFor="brand-known" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Marca Conhecida" : "Known Brand"}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="unknown" id="brand-unknown" />
                        <Label htmlFor="brand-unknown" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Marca Nova/Desconhecida" : "New/Unknown Brand"}
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Nome da Marca" : "Brand Name"}</Label>
                      <Input
                        value={form.brand_name}
                        onChange={(e) => setForm(f => ({ ...f, brand_name: e.target.value }))}
                        placeholder={isPtBr ? "Se não preenchido, será extraído do briefing" : "If empty, will be extracted from briefing"}
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Segmento" : "Segment"}</Label>
                      <Input
                        value={form.brand_segment}
                        onChange={(e) => setForm(f => ({ ...f, brand_segment: e.target.value }))}
                        placeholder={isPtBr ? "Ex: Alimentação, Moda" : "Ex: Food, Fashion"}
                        className="text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-sm text-muted-foreground">{isPtBr ? "Descrição da Marca" : "Brand Description"}</Label>
                    <Textarea
                      value={form.brand_description}
                      onChange={(e) => setForm(f => ({ ...f, brand_description: e.target.value }))}
                      placeholder={isPtBr 
                        ? "Opcional: detalhes adicionais sobre a marca" 
                        : "Optional: additional brand details"}
                      rows={2}
                      className="text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Público-Alvo" : "Target Audience"}</Label>
                      <Input
                        value={form.target_audience}
                        onChange={(e) => setForm(f => ({ ...f, target_audience: e.target.value }))}
                        placeholder={isPtBr ? "Ex: Mulheres 25-40" : "Ex: Women 25-40"}
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Tom Desejado" : "Desired Tone"}</Label>
                      <Input
                        value={form.brand_tone}
                        onChange={(e) => setForm(f => ({ ...f, brand_tone: e.target.value }))}
                        placeholder={isPtBr ? "Ex: Acolhedor, divertido" : "Ex: Warm, fun"}
                        className="text-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-sm text-muted-foreground">{isPtBr ? "Diferenciais" : "Differentiators"}</Label>
                    <Input
                      value={form.brand_differentials}
                      onChange={(e) => setForm(f => ({ ...f, brand_differentials: e.target.value }))}
                      placeholder={isPtBr ? "Ex: Qualidade, preço, atendimento" : "Ex: Quality, price, service"}
                      className="text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Palavras-chave" : "Keywords"}</Label>
                      <Input
                        value={form.brand_keywords}
                        onChange={(e) => setForm(f => ({ ...f, brand_keywords: e.target.value }))}
                        placeholder={isPtBr ? "Ex: artesanal, premium" : "Ex: artisanal, premium"}
                        className="text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-sm text-muted-foreground">{isPtBr ? "Site" : "Website"}</Label>
                      <Input
                        value={form.brand_website}
                        onChange={(e) => setForm(f => ({ ...f, brand_website: e.target.value }))}
                        placeholder="https://..."
                        className="text-sm"
                      />
                    </div>
                  </div>

                  {/* Brand Assets Upload - Optional */}
                  <div className="pt-2">
                    <BrandAssetUpload
                      logoUrl={form.brand_logo_url}
                      productImages={form.brand_product_images}
                      onLogoChange={(url) => setForm(f => ({ ...f, brand_logo_url: url }))}
                      onProductImagesChange={(urls) => setForm(f => ({ ...f, brand_product_images: urls }))}
                    />
                  </div>
                </div>

                {/* Campaign Extras - Optional */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-sm">{isPtBr ? "CTA (Chamada para Ação)" : "Call to Action"}</Label>
                    <Input
                      value={form.cta}
                      onChange={(e) => setForm(f => ({ ...f, cta: e.target.value }))}
                      placeholder={isPtBr ? "Ex: Acesse o link na bio" : "Ex: Shop now with code SUMMER20"}
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">{isPtBr ? "Não Mencionar" : "Do NOT Mention"}</Label>
                    <Input
                      value={form.do_not_say}
                      onChange={(e) => setForm(f => ({ ...f, do_not_say: e.target.value }))}
                      placeholder={isPtBr ? "Preços, concorrentes..." : "Prices, competitors..."}
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Strategic Notes */}
                <div className="space-y-2">
                  <Label>{isPtBr ? "Observações Estratégicas" : "Strategic Notes"}</Label>
                  <Textarea
                    value={form.strategic_notes}
                    onChange={(e) => setForm(f => ({ ...f, strategic_notes: e.target.value }))}
                    placeholder={isPtBr 
                      ? "Informações adicionais, contexto de mercado, instruções especiais..." 
                      : "Additional info, market context, special instructions..."}
                    rows={2}
                  />
                </div>

                {/* Campaign Cadence Section */}
                <div className="space-y-4 p-4 rounded-lg border-2 border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-transparent">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-full bg-amber-500/20 flex items-center justify-center">
                      <Calendar className="h-4 w-4 text-amber-600" />
                    </div>
                    <div>
                      <h4 className="font-semibold flex items-center gap-2">
                        {isPtBr ? "Cadência da Campanha" : "Campaign Cadence"}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {isPtBr 
                          ? "Defina quantidade de conteúdos e frequência de publicação" 
                          : "Define content quantity and publishing frequency"}
                      </p>
                    </div>
                  </div>

                  {/* Content Quantities */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-2 p-3 rounded-lg bg-background/50 border">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-sm">{isPtBr ? "Posts" : "Posts"}</Label>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={10}
                        value={form.posts_per_influencer}
                        onChange={(e) => setForm(f => ({ ...f, posts_per_influencer: parseInt(e.target.value) || 0 }))}
                      />
                      <p className="text-xs text-muted-foreground">{isPtBr ? "por influenciador" : "per influencer"}</p>
                    </div>
                    <div className="space-y-2 p-3 rounded-lg bg-background/50 border">
                      <div className="flex items-center gap-2">
                        <Video className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-sm">{isPtBr ? "Reels" : "Reels"}</Label>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={10}
                        value={form.reels_per_influencer}
                        onChange={(e) => setForm(f => ({ ...f, reels_per_influencer: parseInt(e.target.value) || 0 }))}
                      />
                      <p className="text-xs text-muted-foreground">{isPtBr ? "por influenciador" : "per influencer"}</p>
                    </div>
                    <div className="space-y-2 p-3 rounded-lg bg-background/50 border">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-sm">{isPtBr ? "Stories" : "Stories"}</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={form.stories_enabled}
                          onCheckedChange={(v) => setForm(f => ({ ...f, stories_enabled: v }))}
                        />
                        {form.stories_enabled && (
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={form.stories_per_influencer}
                            onChange={(e) => setForm(f => ({ ...f, stories_per_influencer: parseInt(e.target.value) || 1 }))}
                            className="w-16"
                          />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {form.stories_enabled 
                          ? (isPtBr ? "por influenciador" : "per influencer") 
                          : (isPtBr ? "desativado" : "disabled")}
                      </p>
                    </div>
                  </div>

                  {/* Publishing Frequency */}
                  <div className="space-y-2">
                    <Label className="text-sm">{isPtBr ? "Frequência de Publicação" : "Publishing Frequency"}</Label>
                    <RadioGroup 
                      value={form.publish_frequency} 
                      onValueChange={(v: "daily" | "alternate" | "specific_days" | "campaign_period") => setForm(f => ({ ...f, publish_frequency: v }))}
                      className="grid grid-cols-2 gap-2"
                    >
                      <div className="flex items-center space-x-2 p-2 rounded-lg border bg-background/50">
                        <RadioGroupItem value="campaign_period" id="freq-period" />
                        <Label htmlFor="freq-period" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Distribuído no período" : "Distributed in period"}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2 p-2 rounded-lg border bg-background/50">
                        <RadioGroupItem value="daily" id="freq-daily" />
                        <Label htmlFor="freq-daily" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Diário" : "Daily"}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2 p-2 rounded-lg border bg-background/50">
                        <RadioGroupItem value="alternate" id="freq-alternate" />
                        <Label htmlFor="freq-alternate" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Dia sim, dia não" : "Every other day"}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2 p-2 rounded-lg border bg-background/50">
                        <RadioGroupItem value="specific_days" id="freq-specific" />
                        <Label htmlFor="freq-specific" className="text-xs font-normal cursor-pointer">
                          {isPtBr ? "Dias específicos" : "Specific days"}
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  {/* Specific Days Selection */}
                  {form.publish_frequency === "specific_days" && (
                    <div className="flex flex-wrap gap-2">
                      {[
                        { key: 'monday', pt: 'Seg', en: 'Mon' },
                        { key: 'tuesday', pt: 'Ter', en: 'Tue' },
                        { key: 'wednesday', pt: 'Qua', en: 'Wed' },
                        { key: 'thursday', pt: 'Qui', en: 'Thu' },
                        { key: 'friday', pt: 'Sex', en: 'Fri' },
                        { key: 'saturday', pt: 'Sáb', en: 'Sat' },
                        { key: 'sunday', pt: 'Dom', en: 'Sun' },
                      ].map(day => (
                        <Badge
                          key={day.key}
                          variant={form.publish_days.includes(day.key) ? "default" : "outline"}
                          className="cursor-pointer"
                          onClick={() => {
                            setForm(f => ({
                              ...f,
                              publish_days: f.publish_days.includes(day.key)
                                ? f.publish_days.filter(d => d !== day.key)
                                : [...f.publish_days, day.key]
                            }));
                          }}
                        >
                          {isPtBr ? day.pt : day.en}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Content Summary */}
                  {form.influencer_ids.length > 0 && (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-sm font-medium text-primary">
                        {isPtBr ? "📊 Resumo da Campanha" : "📊 Campaign Summary"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {isPtBr 
                          ? `${form.influencer_ids.length} influenciador(es) × (${form.posts_per_influencer} posts + ${form.reels_per_influencer} reels${form.stories_enabled ? ` + ${form.stories_per_influencer} stories` : ''}) = ${form.influencer_ids.length * (form.posts_per_influencer + form.reels_per_influencer + (form.stories_enabled ? form.stories_per_influencer : 0))} conteúdos totais`
                          : `${form.influencer_ids.length} influencer(s) × (${form.posts_per_influencer} posts + ${form.reels_per_influencer} reels${form.stories_enabled ? ` + ${form.stories_per_influencer} stories` : ''}) = ${form.influencer_ids.length * (form.posts_per_influencer + form.reels_per_influencer + (form.stories_enabled ? form.stories_per_influencer : 0))} total content items`}
                      </p>
                    </div>
                  )}
                </div>

                {/* Dates and Language */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label>{isPtBr ? "Data Início" : "Start Date"}</Label>
                    <Input
                      type="date"
                      value={form.start_date}
                      onChange={(e) => setForm(f => ({ ...f, start_date: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{isPtBr ? "Data Fim" : "End Date"}</Label>
                    <Input
                      type="date"
                      value={form.end_date}
                      onChange={(e) => setForm(f => ({ ...f, end_date: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{isPtBr ? "Idioma Padrão" : "Default Language"}</Label>
                    <Select value={form.language} onValueChange={(v) => setForm(f => ({ ...f, language: v }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pt-BR">Português (BR)</SelectItem>
                        <SelectItem value="en-US">English (US)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Influencer Settings */}
                <div className="space-y-3 p-4 rounded-lg border bg-muted/30">
                  <h4 className="font-medium text-sm">
                    {isPtBr ? "Uso do Influenciador" : "Influencer Usage"}
                  </h4>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-normal">
                        {isPtBr ? "Usar imagem do influenciador na arte" : "Use influencer image in artwork"}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {isPtBr 
                          ? "Se desativado, gera artes conceituais ou de produto" 
                          : "If disabled, generates conceptual or product artwork"}
                      </p>
                    </div>
                    <Switch
                      checked={form.use_influencer_in_art}
                      onCheckedChange={(v) => setForm(f => ({ ...f, use_influencer_in_art: v }))}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-normal">
                        {isPtBr ? "Usar nome do influenciador no texto" : "Use influencer name in text"}
                      </Label>
                    </div>
                    <Switch
                      checked={form.use_influencer_name_in_text}
                      onCheckedChange={(v) => setForm(f => ({ ...f, use_influencer_name_in_text: v }))}
                    />
                  </div>
                </div>

                {/* Influencer Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      {isPtBr ? "Influenciadores" : "Influencers"}
                      {form.influencer_ids.length > 0 && (
                        <Badge variant="secondary">{form.influencer_ids.length}</Badge>
                      )}
                    </Label>
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={selectAllInfluencers}>
                        {isPtBr ? "Selecionar todos" : "Select all"}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={deselectAllInfluencers}>
                        {isPtBr ? "Limpar" : "Clear"}
                      </Button>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="flex gap-2 flex-wrap">
                    <Select value={nicheFilter} onValueChange={setNicheFilter}>
                      <SelectTrigger className="w-[130px] h-8">
                        <Filter className="h-3 w-3 mr-1" />
                        <SelectValue placeholder="Nicho" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isPtBr ? "Todos" : "All"}</SelectItem>
                        {activeNiches.map((niche) => (
                          <SelectItem key={niche.key} value={niche.key}>
                            {getNicheLabel(niche.key, language as 'pt-BR' | 'en-US')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={languageFilter} onValueChange={setLanguageFilter}>
                      <SelectTrigger className="w-[130px] h-8">
                        <Languages className="h-3 w-3 mr-1" />
                        <SelectValue placeholder="Idioma" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isPtBr ? "Todos" : "All"}</SelectItem>
                        <SelectItem value="pt-BR">pt-BR</SelectItem>
                        <SelectItem value="en-US">en-US</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[130px] h-8">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isPtBr ? "Todos" : "All"}</SelectItem>
                        <SelectItem value="active">{isPtBr ? "Ativos" : "Active"}</SelectItem>
                        <SelectItem value="paused">{isPtBr ? "Pausados" : "Paused"}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Influencer Grid */}
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                    {filteredInfluencers?.map((inf) => (
                      <div
                        key={inf.id}
                        className={`flex items-center space-x-2 p-2 rounded-md border cursor-pointer transition-colors ${
                          form.influencer_ids.includes(inf.id) 
                            ? "bg-primary/10 border-primary/30" 
                            : "border-border/50 hover:bg-muted/30"
                        }`}
                        onClick={() => toggleInfluencer(inf.id)}
                      >
                        <Checkbox
                          checked={form.influencer_ids.includes(inf.id)}
                          onCheckedChange={() => toggleInfluencer(inf.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{inf.name}</p>
                          <div className="flex items-center gap-1">
                            <Badge variant="outline" className="text-[10px] px-1">{inf.niche}</Badge>
                            <span className="text-[10px] text-muted-foreground">{inf.language}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  {isPtBr ? "Cancelar" : "Cancel"}
                </Button>
                <Button onClick={handleSubmit} disabled={!form.name || createCampaign.isPending}>
                  {createCampaign.isPending ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {isPtBr ? "Criando..." : "Creating..."}</>
                  ) : (
                    isPtBr ? "Criar Campanha" : "Create Campaign"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Campaigns Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-32 bg-muted/50 rounded-lg" />
                </CardContent>
              </Card>
            ))
          ) : campaigns?.length === 0 ? (
            <Card className="col-span-full">
              <CardContent className="py-12 text-center">
                <Target className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">{isPtBr ? "Nenhuma campanha ainda" : "No campaigns yet"}</p>
                <p className="text-sm text-muted-foreground/70">
                  {isPtBr ? "Crie sua primeira campanha para começar" : "Create your first campaign to get started"}
                </p>
              </CardContent>
            </Card>
          ) : (
              campaigns?.map((campaign) => {
                // Priority: 1st content image > brand logo > demo image
                const contentImage = campaignImages?.[campaign.id];
                const productImage = Array.isArray(campaign.brand_product_images) && campaign.brand_product_images.length > 0
                  ? campaign.brand_product_images[0]
                  : null;
                const campaignImage = contentImage || campaign.brand_logo_url || productImage || DEMO_CAMPAIGN_IMAGES[campaign.id];
                
                return (
                  <Card key={campaign.id} className="group hover:border-primary/30 transition-colors overflow-hidden">
                    {/* Campaign Image */}
                    <div 
                      className="relative h-40 cursor-pointer overflow-hidden bg-muted"
                      onClick={() => navigate(`/campaigns/${campaign.id}`)}
                    >
                      {campaignImage ? (
                        <>
                          <img 
                            src={campaignImage} 
                            alt={campaign.name} 
                            className="w-full h-full object-cover transition-transform group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
                          <div className="absolute bottom-2 right-2">
                            <ZoomIn className="w-5 h-5 text-white/70 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
                          <ImageOff className="h-10 w-10 mb-2 opacity-50" />
                          <span className="text-xs">{isPtBr ? "Sem imagem disponível" : "No image available"}</span>
                        </div>
                      )}
                    </div>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg truncate">{campaign.name}</CardTitle>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingCampaign({ id: campaign.id, name: campaign.name });
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </div>
                          {campaign.brand_name && (
                            <p className="text-sm text-muted-foreground">{campaign.brand_name}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Badge variant={getStatusColor(campaign.status) === 'success' ? 'default' : 'secondary'}>{campaign.status}</Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeletingCampaignId(campaign.id);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      {/* Owner assignment */}
                      <div className="mt-2">
                        <OwnerAssignmentPopover
                          currentOwnerId={(campaign as any).b2c_user_id}
                          entityId={campaign.id}
                          entityType="campaign"
                        />
                      </div>
                      {(campaign.objective || campaign.campaign_prompt) && (
                        <CardDescription className="line-clamp-2">
                          {campaign.objective || campaign.campaign_prompt}
                        </CardDescription>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {campaign.cta && (
                        <div className="p-2 rounded bg-primary/5 border border-primary/10">
                          <p className="text-xs text-muted-foreground">CTA</p>
                          <p className="text-sm font-medium truncate">{campaign.cta}</p>
                        </div>
                      )}
                      
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {isPtBr ? "Duração" : "Duration"}
                        </span>
                        <span className="text-xs">
                          {campaign.start_date && campaign.end_date ? (
                            `${format(new Date(campaign.start_date), "MMM d")} - ${format(new Date(campaign.end_date), "MMM d")}`
                          ) : (
                            isPtBr ? "Não definido" : "Not set"
                          )}
                        </span>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2 border-t">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="flex-1 gap-1"
                          onClick={() => navigate(`/campaigns/${campaign.id}`)}
                        >
                          <Eye className="h-3 w-3" />
                          {isPtBr ? "Ver" : "View"}
                        </Button>
                        
                        {campaign.status === 'Draft' && (
                          <Button 
                            size="sm" 
                            className="flex-1 gap-1"
                            onClick={() => handleGenerate(campaign.id)}
                            disabled={generateCampaign.isPending}
                          >
                            {generateCampaign.isPending ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            {isPtBr ? "Gerar" : "Generate"}
                          </Button>
                        )}
                        
                        {campaign.status === 'Generated' && (
                          <Button 
                            size="sm" 
                            className="flex-1 gap-1"
                            onClick={() => handleApprove(campaign.id)}
                            disabled={approveCampaign.isPending}
                          >
                            {approveCampaign.isPending ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            {isPtBr ? "Aprovar" : "Approve"}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </div>

        {/* Edit Name Dialog */}
        <Dialog open={!!editingCampaign} onOpenChange={(open) => !open && setEditingCampaign(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{isPtBr ? "Editar Nome da Campanha" : "Edit Campaign Name"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{isPtBr ? "Nome" : "Name"}</Label>
                <Input
                  value={editingCampaign?.name || ""}
                  onChange={(e) => setEditingCampaign(prev => prev ? { ...prev, name: e.target.value } : null)}
                  placeholder={isPtBr ? "Nome da campanha" : "Campaign name"}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingCampaign(null)}>
                {isPtBr ? "Cancelar" : "Cancel"}
              </Button>
              <Button onClick={handleSaveName} disabled={updateCampaign.isPending}>
                {updateCampaign.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {isPtBr ? "Salvando..." : "Saving..."}</>
                ) : (
                  isPtBr ? "Salvar" : "Save"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deletingCampaignId} onOpenChange={(open) => !open && setDeletingCampaignId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{isPtBr ? "Excluir Campanha?" : "Delete Campaign?"}</AlertDialogTitle>
              <AlertDialogDescription>
                {isPtBr 
                  ? "Esta ação não pode ser desfeita. A campanha e todo o seu conteúdo serão permanentemente excluídos."
                  : "This action cannot be undone. The campaign and all its content will be permanently deleted."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{isPtBr ? "Cancelar" : "Cancel"}</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteCampaign.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {isPtBr ? "Excluindo..." : "Deleting..."}</>
                ) : (
                  isPtBr ? "Excluir" : "Delete"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DashboardLayout>
    );
  };

export default Campaigns;
