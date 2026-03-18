import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Power, PowerOff, Globe, ImagePlus, Loader2, MoreHorizontal, Archive, Trash2, RotateCcw, Sparkles, FileText, User, Clock, CheckCircle, Building2, Shield, XCircle, UserPlus, Upload, Wand2, X, Send } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { ProfilePhotoLightbox } from "@/components/ui/ProfilePhotoLightbox";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useInfluencers, useUpdateInfluencerStatus, useBulkUpdateInfluencerLanguage, useCreateInfluencer, usePauseAllInfluencers, useResumeAllInfluencers, useUpdateInfluencerVisibility } from "@/hooks/useInfluencers";
import { useShareboostReadinessBatch, useToggleAutoPublish, useToggleAutoApprove } from "@/hooks/useAutoPublish";
import { Switch } from "@/components/ui/switch";
import { useArchiveInfluencer, useDeleteInfluencer } from "@/hooks/useInfluencerManagement";
import { useSettings } from "@/hooks/useSettings";
import { useLanguage } from "@/contexts/LanguageContext";
import { Skeleton } from "@/components/ui/skeleton";
import { SUPPORTED_LANGUAGES } from "@/lib/dateUtils";
import { getActiveNiches, getNicheLabel, NicheKey } from "@/lib/niches";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { InfluencerMetricsDisplay } from "@/components/metrics/InfluencerMetricsDisplay";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Influencer, NicheType } from "@/types/database";
import { MultiClientPopover } from "@/components/admin/MultiClientPopover";

// Owner profile type for filter display
interface OwnerProfile {
  id: string;
  email: string;
  full_name: string | null;
}

const Index = () => {
  const { t, language } = useLanguage();
  const activeNiches = getActiveNiches();
  const [search, setSearch] = useState("");
  const [nicheFilter, setNicheFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("active"); // Default to not show archived
  const [approvalFilter, setApprovalFilter] = useState<string>("all"); // New: filter by approval status
  const [ownerFilter, setOwnerFilter] = useState<string>("all"); // New: filter by owner
  const [showArchived, setShowArchived] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkLanguageOpen, setBulkLanguageOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string>("pt-BR");
  const [generatingPhotoFor, setGeneratingPhotoFor] = useState<string | null>(null);
  const [lightboxInfluencer, setLightboxInfluencer] = useState<Influencer | null>(null);
  const [ownerProfiles, setOwnerProfiles] = useState<OwnerProfile[]>([]);
  const [updatingVisibilityId, setUpdatingVisibilityId] = useState<string | null>(null);
  
  // Create influencer dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creationMode, setCreationMode] = useState<"automatic" | "prompt">("automatic");
  const [photoMode, setPhotoMode] = useState<"ai" | "upload">("ai");
  const [uploadedPhoto, setUploadedPhoto] = useState<File | null>(null);
  const [uploadedPhotoPreview, setUploadedPhotoPreview] = useState<string | null>(null);
  const [newInfluencer, setNewInfluencer] = useState({
    name: "",
    handle: "",
    niche: "" as NicheType | "",
    language: "pt-BR",
    gender: "" as "male" | "female" | "",
  });
  const [promptDescription, setPromptDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const { data: influencers, isLoading, refetch } = useInfluencers();
  const { data: settings } = useSettings();
  const updateStatus = useUpdateInfluencerStatus();
  const bulkUpdateLanguage = useBulkUpdateInfluencerLanguage();
  const createInfluencer = useCreateInfluencer();
  const archiveInfluencer = useArchiveInfluencer();
  const pauseAll = usePauseAllInfluencers();
  const resumeAll = useResumeAllInfluencers();
  const updateVisibility = useUpdateInfluencerVisibility();
  const toggleAutoPublish = useToggleAutoPublish();
  const toggleAutoApprove = useToggleAutoApprove();
  const queryClient = useQueryClient();

  // Batch-check shareboost readiness for all influencers
  const allInfluencerIds = influencers?.map((i) => i.id) ?? [];
  const { data: shareboostReadiness } = useShareboostReadinessBatch(allInfluencerIds);
  
  const defaultLanguage = settings?.default_influencer_language || "pt-BR";

  // Fetch unique owner profiles for filter
  useEffect(() => {
    if (influencers) {
      const uniqueOwnerIds = [...new Set(influencers
        .map(i => (i as any).created_by)
        .filter(Boolean)
      )];
      
      if (uniqueOwnerIds.length > 0) {
        supabase
          .from("profiles")
          .select("id, email, full_name")
          .in("id", uniqueOwnerIds)
          .then(({ data }) => {
            if (data) setOwnerProfiles(data);
          });
      }
    }
  }, [influencers]);

  // Count pending approvals
  const pendingApprovalCount = influencers?.filter(
    i => (i as any).subscription_status === "pending_approval" && !(i as any).approved_at
  ).length || 0;

  const filteredInfluencers = influencers?.filter((inf) => {
    const matchesSearch =
      inf.name.toLowerCase().includes(search.toLowerCase()) ||
      inf.handle.toLowerCase().includes(search.toLowerCase());
    const matchesNiche = nicheFilter === "all" || inf.niche === nicheFilter;
    
    // Status filter logic - hide archived by default
    const isArchived = inf.status === "Archived";
    if (!showArchived && isArchived) return false;
    
    const matchesStatus = statusFilter === "all" || 
      (statusFilter === "active" && (inf.status === "Active" || inf.status === "Paused")) ||
      inf.status === statusFilter;
    
    // Approval filter
    const subscriptionStatus = (inf as any).subscription_status;
    const approvedAt = (inf as any).approved_at;
    let matchesApproval = true;
    if (approvalFilter === "pending") {
      matchesApproval = subscriptionStatus === "pending_approval" && !approvedAt && subscriptionStatus !== "rejected";
    } else if (approvalFilter === "approved") {
      matchesApproval = !!approvedAt && subscriptionStatus !== "rejected";
    } else if (approvalFilter === "rejected") {
      matchesApproval = subscriptionStatus === "rejected";
    } else if (approvalFilter === "internal") {
      matchesApproval = (inf as any).owner_type === "internal" || !(inf as any).created_by;
    }
    
    // Owner filter - considers both created_by (user) and brand_client_id (B2B)
    let matchesOwner = true;
    const hasUserOwner = !!(inf as any).created_by;
    const hasBrandOwner = !!(inf as any).brand_client_id;
    
    if (ownerFilter === "none") {
      // No owner = no created_by AND no brand_client_id
      matchesOwner = !hasUserOwner && !hasBrandOwner;
    } else if (ownerFilter === "has_owner") {
      // Has any type of owner
      matchesOwner = hasUserOwner || hasBrandOwner;
    } else if (ownerFilter !== "all") {
      // Specific user owner
      matchesOwner = (inf as any).created_by === ownerFilter;
    }
    
    return matchesSearch && matchesNiche && matchesStatus && matchesApproval && matchesOwner;
  });

  const handleToggleStatus = (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "Active" ? "Paused" : "Active";
    updateStatus.mutate({ id, status: newStatus as "Active" | "Paused" });
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked && filteredInfluencers) {
      setSelectedIds(filteredInfluencers.map(i => i.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(i => i !== id));
    }
  };

  const handleBulkLanguageApply = () => {
    const languageValue = selectedLanguage === "default" ? null : selectedLanguage;
    bulkUpdateLanguage.mutate({ ids: selectedIds, language: languageValue }, {
      onSuccess: () => {
        setBulkLanguageOpen(false);
        setSelectedIds([]);
      }
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error("Por favor, selecione uma imagem válida");
      return;
    }
    
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 10MB");
      return;
    }
    
    setUploadedPhoto(file);
    setUploadedPhotoPreview(URL.createObjectURL(file));
  };

  const clearUploadedPhoto = () => {
    setUploadedPhoto(null);
    if (uploadedPhotoPreview) {
      URL.revokeObjectURL(uploadedPhotoPreview);
      setUploadedPhotoPreview(null);
    }
  };

  const handleCreateInfluencer = async () => {
    if (!newInfluencer.name.trim() || !newInfluencer.handle.trim() || !newInfluencer.niche || !newInfluencer.gender) {
      toast.error(t("index.fill_required_fields") || "Please fill all required fields (including gender)");
      return;
    }

    // Validate photo is uploaded if upload mode is selected
    if (photoMode === "upload" && !uploadedPhoto) {
      toast.error("Por favor, faça upload de uma foto ou escolha o modo IA");
      return;
    }

    setIsCreating(true);
    console.log("[Index] Creating influencer:", newInfluencer, "photoMode:", photoMode);

    try {
      const influencer = await createInfluencer.mutateAsync({
        name: newInfluencer.name,
        handle: newInfluencer.handle,
        niche: newInfluencer.niche as NicheType,
        language: newInfluencer.language,
        gender: newInfluencer.gender as 'male' | 'female' | undefined || undefined,
      });

      console.log("[Index] Influencer created:", influencer.id);

      // Auto-generate persona (with optional prompt description)
      toast.info(t("index.generating_persona") || "Generating persona...");
      try {
        await supabase.functions.invoke("generate-persona", {
          body: { 
            influencerId: influencer.id,
            promptDescription: creationMode === "prompt" ? promptDescription : undefined,
          },
        });
        console.log("[Index] Persona generated");
      } catch (e) {
        console.error("[Index] Persona generation error:", e);
      }

      // Handle photo based on mode
      if (photoMode === "upload" && uploadedPhoto) {
        // Upload the photo as anchor
        toast.info("Fazendo upload da foto...");
        try {
          const fileExt = uploadedPhoto.name.split('.').pop() || 'jpg';
          const fileName = `${influencer.id}/anchor-closeup.${fileExt}`;
          
          const { error: uploadError } = await supabase.storage
            .from('influencer-identity')
            .upload(fileName, uploadedPhoto, { upsert: true });
          
          if (uploadError) throw uploadError;
          
          const { data: { publicUrl } } = supabase.storage
            .from('influencer-identity')
            .getPublicUrl(fileName);
          
          // Update influencer with the uploaded photo as anchor
          const anchorImages = [{
            type: "closeup",
            url: publicUrl,
            uploaded: true,
          }];
          
          // CRITICAL: Must set anchor_face_url AND identity_reference_url for backend to find anchor
          await supabase.from("influencers").update({
            profile_photo_url: publicUrl,
            profile_photo_status: "Ready",
            anchor_face_url: publicUrl,
            identity_reference_url: publicUrl,
            anchor_images: anchorImages,
            // Note: identity_pack_status is controlled by backend, not frontend
          }).eq("id", influencer.id);
          
          console.log("[Index] Photo uploaded as anchor:", publicUrl);
          toast.success("Foto âncora definida!");
        } catch (e) {
          console.error("[Index] Photo upload error:", e);
          toast.error("Erro ao fazer upload da foto");
        }
      } else {
        // AI mode: generate profile photo only (no identity pack)
        toast.info(t("index.generating_photo") || "Generating profile photo...");
        try {
          await supabase.functions.invoke("generate-profile-photo", {
            body: { influencerId: influencer.id },
          });
          console.log("[Index] Profile photo generated");
          toast.success("Foto de perfil gerada!");
        } catch (e) {
          console.error("[Index] Profile photo generation error:", e);
        }
      }

      // Refetch and close dialog
      await refetch();
      setCreateDialogOpen(false);
      setNewInfluencer({ name: "", handle: "", niche: "", language: "pt-BR", gender: "" });
      setPromptDescription("");
      setCreationMode("automatic");
      setPhotoMode("ai");
      clearUploadedPhoto();
      toast.success(t("index.influencer_created") || "Influencer created successfully!");
    } catch (error) {
      console.error("[Index] Create influencer error:", error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateProfilePhoto = async (influencerId: string) => {
    setGeneratingPhotoFor(influencerId);
    try {
      const { data, error } = await supabase.functions.invoke("generate-profile-photo", {
        body: { influencerId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(t("msg.success"));
      refetch();
    } catch (error) {
      console.error("Error generating profile photo:", error);
      toast.error(t("msg.error"));
    } finally {
      setGeneratingPhotoFor(null);
    }
  };

  const allSelected = filteredInfluencers?.length ? selectedIds.length === filteredInfluencers.length : false;
  const someSelected = selectedIds.length > 0;
  
  const influencersMissingPhotos = influencers?.filter(
    (i) => i.status === "Active" && (!(i as any).profile_photo_url || (i as any).profile_photo_status === "None")
  ) || [];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{t("index.title")}</h1>
              {influencers && (
                <span className="inline-flex items-center justify-center h-6 px-2.5 text-xs font-medium rounded-full bg-muted text-muted-foreground">
                  {influencers.length}
                </span>
              )}
            </div>
            <p className="text-muted-foreground text-sm mt-1">
              {t("index.description")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Pause/Resume All buttons */}
            <Button
              variant="outline"
              className="gap-2 border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10"
              onClick={() => pauseAll.mutate()}
              disabled={pauseAll.isPending || !influencers?.some(i => i.status === "Active")}
            >
              {pauseAll.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PowerOff className="h-4 w-4" />
              )}
              Pausar Todos
            </Button>
            <Button
              variant="outline"
              className="gap-2 border-green-500/50 text-green-500 hover:bg-green-500/10"
              onClick={() => resumeAll.mutate()}
              disabled={resumeAll.isPending || !influencers?.some(i => i.status === "Paused")}
            >
              {resumeAll.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className="h-4 w-4" />
              )}
              Retomar Todos
            </Button>
            
            {influencersMissingPhotos.length > 0 && (
              <Button
                variant="outline"
                className="gap-2"
                onClick={async () => {
                  for (const inf of influencersMissingPhotos) {
                    await handleGenerateProfilePhoto(inf.id);
                  }
                }}
                disabled={!!generatingPhotoFor}
              >
                {generatingPhotoFor ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                {t("index.generate_photos")} ({influencersMissingPhotos.length})
              </Button>
            )}
            {someSelected && (
              <Button 
                variant="outline" 
                className="gap-2"
                onClick={() => setBulkLanguageOpen(true)}
              >
                <Globe className="h-4 w-4" />
                {t("index.set_language")} ({selectedIds.length})
              </Button>
            )}
            <Button className="gap-2" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("index.new_influencer")}
            </Button>
          </div>
        </div>

        {/* Create Influencer Dialog */}
        <Dialog open={createDialogOpen} onOpenChange={(open) => {
          setCreateDialogOpen(open);
          if (!open) {
            setCreationMode("automatic");
            setPromptDescription("");
            setPhotoMode("ai");
            clearUploadedPhoto();
          }
        }}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("index.new_influencer")}</DialogTitle>
              <DialogDescription>
                {t("index.create_influencer_desc") || "Create a new AI influencer with automatic or prompt-guided persona."}
              </DialogDescription>
            </DialogHeader>
            
            {/* Creation Mode Tabs */}
            <div className="flex gap-2 mb-4">
              <Button
                type="button"
                variant={creationMode === "automatic" ? "default" : "outline"}
                size="sm"
                onClick={() => setCreationMode("automatic")}
                disabled={isCreating}
                className="flex-1"
              >
                <Sparkles className="h-4 w-4 mr-1.5" />
                {t("index.mode_automatic") || "Automático"}
              </Button>
              <Button
                type="button"
                variant={creationMode === "prompt" ? "default" : "outline"}
                size="sm"
                onClick={() => setCreationMode("prompt")}
                disabled={isCreating}
                className="flex-1"
              >
                <FileText className="h-4 w-4 mr-1.5" />
                {t("index.mode_prompt") || "Guiado por Prompt"}
              </Button>
            </div>

            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label htmlFor="name">{t("label.name")} *</Label>
                <Input
                  id="name"
                  placeholder="Sofia Martins"
                  value={newInfluencer.name}
                  onChange={(e) => setNewInfluencer(prev => ({ ...prev, name: e.target.value }))}
                  disabled={isCreating}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="handle">Handle *</Label>
                <Input
                  id="handle"
                  placeholder="sofiamartins.style"
                  value={newInfluencer.handle}
                  onChange={(e) => setNewInfluencer(prev => ({ ...prev, handle: e.target.value }))}
                  disabled={isCreating}
                />
                <p className="text-xs text-muted-foreground">
                  {t("index.handle_hint") || "Without @ symbol. Will be normalized automatically."}
                </p>
              </div>
              <div className="grid gap-2">
                <Label>{t("influencer.niche")} *</Label>
                <Select 
                  value={newInfluencer.niche} 
                  onValueChange={(v) => setNewInfluencer(prev => ({ ...prev, niche: v as NicheType }))}
                  disabled={isCreating}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("index.select_niche") || "Select niche"} />
                  </SelectTrigger>
                  <SelectContent>
                    {activeNiches.map((niche) => (
                      <SelectItem key={niche.key} value={niche.key}>
                        {getNicheLabel(niche.key, language as 'pt-BR' | 'en-US')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>{t("settings.language")}</Label>
                <Select 
                  value={newInfluencer.language} 
                  onValueChange={(v) => setNewInfluencer(prev => ({ ...prev, language: v }))}
                  disabled={isCreating}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map(lang => (
                      <SelectItem key={lang.value} value={lang.value}>
                        {lang.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Gênero *</Label>
                <Select 
                  value={newInfluencer.gender} 
                  onValueChange={(v) => setNewInfluencer(prev => ({ ...prev, gender: v as "male" | "female" }))}
                  disabled={isCreating}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o gênero" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Feminino</SelectItem>
                    <SelectItem value="male">Masculino</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Photo Mode Selection */}
              <div className="grid gap-2">
                <Label>Foto de Perfil *</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={photoMode === "ai" ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setPhotoMode("ai");
                      clearUploadedPhoto();
                    }}
                    disabled={isCreating}
                    className="flex-1"
                  >
                    <Wand2 className="h-4 w-4 mr-1.5" />
                    Gerar por IA
                  </Button>
                  <Button
                    type="button"
                    variant={photoMode === "upload" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPhotoMode("upload")}
                    disabled={isCreating}
                    className="flex-1"
                  >
                    <Upload className="h-4 w-4 mr-1.5" />
                    Fazer Upload
                  </Button>
                </div>
                
                {photoMode === "upload" && (
                  <div className="mt-2">
                    {uploadedPhotoPreview ? (
                      <div className="relative inline-block">
                        <img 
                          src={uploadedPhotoPreview} 
                          alt="Preview" 
                          className="w-24 h-24 object-cover rounded-lg border"
                        />
                        <button
                          type="button"
                          onClick={clearUploadedPhoto}
                          className="absolute -top-2 -right-2 p-1 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          disabled={isCreating}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex flex-col items-center justify-center pt-2 pb-3">
                          <Upload className="h-6 w-6 mb-1 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">Clique para selecionar</p>
                        </div>
                        <input 
                          type="file" 
                          className="hidden" 
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          disabled={isCreating}
                        />
                      </label>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      Esta foto será usada como âncora para gerar variações consistentes.
                    </p>
                  </div>
                )}
                
                {photoMode === "ai" && (
                  <p className="text-xs text-muted-foreground">
                    A IA criará uma identidade visual única baseada no nicho e persona.
                  </p>
                )}
              </div>

              {/* Prompt-guided mode textarea */}
              {creationMode === "prompt" && (
                <div className="grid gap-2">
                  <Label htmlFor="prompt-desc">
                    {t("index.persona_prompt") || "Descreva a persona desejada"}
                  </Label>
                  <textarea
                    id="prompt-desc"
                    className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder={t("index.persona_prompt_placeholder") || "Ex: Uma influenciadora de fitness focada em treinos em casa para mães, tom amigável e motivacional, evita falar de dietas restritivas..."}
                    value={promptDescription}
                    onChange={(e) => setPromptDescription(e.target.value)}
                    disabled={isCreating}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("index.prompt_hint") || "A IA usará este prompt para gerar a persona, tom de voz e limites de comportamento."}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={isCreating}>
                {t("action.cancel")}
              </Button>
              <Button onClick={handleCreateInfluencer} disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("index.creating") || "Creating..."}
                  </>
                ) : (
                  t("action.create") || "Create"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col gap-4">
            {/* First row: Search and main filters */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("index.search_placeholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={nicheFilter} onValueChange={setNicheFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue placeholder={t("index.all_niches")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("index.all_niches")}</SelectItem>
                  {activeNiches.map((niche) => (
                    <SelectItem key={niche.key} value={niche.key}>
                      {getNicheLabel(niche.key, language as 'pt-BR' | 'en-US')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder={t("index.all_status")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("index.all_status")}</SelectItem>
                  <SelectItem value="active">{t("status.active")}/{t("status.paused")}</SelectItem>
                  <SelectItem value="Active">{t("status.active")}</SelectItem>
                  <SelectItem value="Paused">{t("status.paused")}</SelectItem>
                  <SelectItem value="Archived">{t("status.archived") || "Archived"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Second row: Approval and Owner filters */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <Select value={approvalFilter} onValueChange={setApprovalFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Aprovação" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="pending">
                    <span className="flex items-center gap-2">
                      <Clock className="h-3 w-3 text-yellow-500" />
                      Pendente Aprovação {pendingApprovalCount > 0 && `(${pendingApprovalCount})`}
                    </span>
                  </SelectItem>
                  <SelectItem value="approved">
                    <span className="flex items-center gap-2">
                      <CheckCircle className="h-3 w-3 text-green-500" />
                      Aprovados
                    </span>
                  </SelectItem>
                  <SelectItem value="rejected">
                    <span className="flex items-center gap-2">
                      <XCircle className="h-3 w-3 text-red-500" />
                      Rejeitados
                    </span>
                  </SelectItem>
                  <SelectItem value="internal">
                    <span className="flex items-center gap-2">
                      <Building2 className="h-3 w-3 text-blue-500" />
                      Sistema
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Proprietário" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os proprietários</SelectItem>
                  <SelectItem value="none">
                    <span className="flex items-center gap-2">
                      <Building2 className="h-3 w-3 text-muted-foreground" />
                      Sem proprietário
                    </span>
                  </SelectItem>
                  <SelectItem value="has_owner">
                    <span className="flex items-center gap-2">
                      <User className="h-3 w-3 text-muted-foreground" />
                      Com proprietário
                    </span>
                  </SelectItem>
                  {ownerProfiles.map((owner) => (
                    <SelectItem key={owner.id} value={owner.id}>
                      <span className="flex items-center gap-2">
                        <User className="h-3 w-3" />
                        {owner.full_name || owner.email?.split("@")[0]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <div className="flex items-center space-x-2 ml-auto">
                <Checkbox
                  id="show-archived"
                  checked={showArchived}
                  onCheckedChange={(checked) => setShowArchived(!!checked)}
                />
                <Label htmlFor="show-archived" className="text-sm text-muted-foreground">
                  {t("index.show_archived") || "Show archived"}
                </Label>
              </div>
            </div>
          </div>
        </Card>

        {/* Table */}
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox 
                    checked={allSelected}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>{t("label.avatar")}</TableHead>
                <TableHead>{t("nav.influencers").slice(0, -1)}</TableHead>
                <TableHead>{t("influencer.niche")}</TableHead>
                <TableHead>Clientes</TableHead>
                <TableHead>{t("settings.language")}</TableHead>
                <TableHead>{t("label.frequency")}</TableHead>
                <TableHead>{t("filter.status")}</TableHead>
                <TableHead>{t("label.risk")}</TableHead>
                <TableHead className="text-center">
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">📸</TooltipTrigger>
                    <TooltipContent>Mostrar no Instagram Card (landing pública)</TooltipContent>
                  </Tooltip>
                </TableHead>
                <TableHead className="text-center">
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">🏭</TooltipTrigger>
                    <TooltipContent>Mostrar na Fábrica de Conteúdo (landing pública)</TooltipContent>
                  </Tooltip>
                </TableHead>
                <TableHead className="text-center">
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <CheckCircle className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>Auto Approve — aprova conteúdo automaticamente</TooltipContent>
                  </Tooltip>
                </TableHead>
                <TableHead className="text-center">
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <Send className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>Auto Publish via Shareboost</TooltipContent>
                  </Tooltip>
                </TableHead>
                <TableHead className="text-right">{t("label.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                    <TableCell><Skeleton className="h-10 w-10 rounded-full" /></TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredInfluencers?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={13} className="text-center py-12 text-muted-foreground">
                    {t("index.no_influencers")}
                  </TableCell>
                </TableRow>
              ) : (
                filteredInfluencers?.map((influencer) => (
                  <TableRow key={influencer.id} className="group">
                    <TableCell>
                      <Checkbox 
                        checked={selectedIds.includes(influencer.id)}
                        onCheckedChange={(checked) => handleSelectOne(influencer.id, !!checked)}
                        aria-label={`Select ${influencer.name}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div 
                        className="relative cursor-pointer"
                        onClick={() => (influencer as any).profile_photo_url && setLightboxInfluencer(influencer)}
                      >
                        <InfluencerAvatar
                          photoUrl={(influencer as any).profile_photo_url}
                          name={influencer.name}
                          size="md"
                        />
                        {!(influencer as any).profile_photo_url && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary/20 hover:bg-primary/40"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleGenerateProfilePhoto(influencer.id);
                            }}
                            disabled={generatingPhotoFor === influencer.id}
                          >
                            {generatingPhotoFor === influencer.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ImagePlus className="h-3 w-3" />
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Link 
                          to={`/influencer/${influencer.id}`}
                          className="block hover:text-primary transition-colors"
                        >
                          <p className="font-medium">{influencer.name}</p>
                          <p className="text-sm text-muted-foreground font-mono">
                            @{influencer.handle}
                          </p>
                        </Link>
                        {/* Approval Badges */}
                        <div className="flex flex-wrap gap-1 mt-1">
                          {(influencer as any).subscription_status === "pending_approval" && !(influencer as any).approved_at && (influencer as any).subscription_status !== "rejected" && (
                            <Badge variant="outline" className="gap-1 text-[10px] h-5 px-1.5 bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                              <Clock className="h-2.5 w-2.5" />
                              Pendente
                            </Badge>
                          )}
                          {(influencer as any).subscription_status === "rejected" && (
                            <Badge variant="outline" className="gap-1 text-[10px] h-5 px-1.5 bg-red-500/10 text-red-600 border-red-500/30">
                              <XCircle className="h-2.5 w-2.5" />
                              Rejeitado
                            </Badge>
                          )}
                          {(influencer as any).approved_at && (influencer as any).subscription_status !== "rejected" && (
                            <Badge variant="outline" className="gap-1 text-[10px] h-5 px-1.5 bg-green-500/10 text-green-600 border-green-500/30">
                              <CheckCircle className="h-2.5 w-2.5" />
                              Aprovado
                            </Badge>
                          )}
                        </div>
                        <InfluencerMetricsDisplay influencerId={influencer.id} variant="compact" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <NicheBadge niche={influencer.niche} />
                    </TableCell>
                    <TableCell>
                      <MultiClientPopover
                        influencerId={influencer.id}
                      />
                    </TableCell>
                    <TableCell>
                      <LanguageBadge language={(influencer as any).language || defaultLanguage} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {influencer.posting_frequency}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={influencer.status.toLowerCase() as any} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={influencer.risk_level.toLowerCase() as any} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={(influencer as any).show_in_instagram_cards !== false}
                        onCheckedChange={(checked) => {
                          setUpdatingVisibilityId(influencer.id);
                          updateVisibility.mutate(
                            {
                              id: influencer.id,
                              showInInstagramCards: checked,
                            },
                            {
                              onSettled: () => setUpdatingVisibilityId(null),
                            },
                          );
                        }}
                        disabled={updatingVisibilityId === influencer.id}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={(influencer as any).show_in_content_factory !== false}
                        onCheckedChange={(checked) => {
                          setUpdatingVisibilityId(influencer.id);
                          updateVisibility.mutate(
                            {
                              id: influencer.id,
                              showInContentFactory: checked,
                            },
                            {
                              onSettled: () => setUpdatingVisibilityId(null),
                            },
                          );
                        }}
                        disabled={updatingVisibilityId === influencer.id}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div>
                              <Switch
                                checked={(influencer as any).auto_approve_enabled !== false}
                                onCheckedChange={(checked) => {
                                  toggleAutoApprove.mutate({
                                    influencerId: influencer.id,
                                    enabled: checked,
                                  });
                                }}
                              />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            {(influencer as any).auto_approve_enabled !== false
                              ? "Auto Approve ativo — conteúdo aprovado automaticamente ao ser criado"
                              : (influencer as any).brand_client_id
                                ? "Auto Approve desligado — cliente deve aprovar o conteúdo"
                                : "Auto Approve desligado — admin deve aprovar manualmente"}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="text-center">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div>
                              {(() => {
                                const readiness = shareboostReadiness?.[influencer.id];
                                const isReady = readiness?.ready === true;
                                const isEnabled = (influencer as any).auto_publish_enabled === true;
                                return (
                                  <Switch
                                    checked={isEnabled}
                                    disabled={!isReady && !isEnabled}
                                    onCheckedChange={(checked) => {
                                      if (checked && !isReady) {
                                        toast.error(readiness?.reason || "Integração Shareboost não configurada");
                                        return;
                                      }
                                      toggleAutoPublish.mutate({
                                        influencerId: influencer.id,
                                        enabled: checked,
                                      });
                                    }}
                                  />
                                );
                              })()}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            {(() => {
                              const readiness = shareboostReadiness?.[influencer.id];
                              const isReady = readiness?.ready === true;
                              const isEnabled = (influencer as any).auto_publish_enabled === true;
                              if (!isReady && !isEnabled) {
                                return readiness?.reason || "Configure integração Shareboost primeiro";
                              }
                              return isEnabled
                                ? "Auto Publish ativo — novos conteúdos entram automaticamente na fila"
                                : "Auto Publish desligado — publicação apenas manual";
                            })()}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {influencer.status !== "Archived" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleStatus(influencer.id, influencer.status)}
                            className={influencer.status === "Active" ? "text-warning" : "text-success"}
                          >
                            {influencer.status === "Active" ? (
                              <><PowerOff className="h-4 w-4 mr-1" /> {t("action.pause")}</>
                            ) : (
                              <><Power className="h-4 w-4 mr-1" /> {t("action.resume")}</>
                            )}
                          </Button>
                        )}
                        {influencer.status === "Archived" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => archiveInfluencer.mutate({ influencerId: influencer.id, restore: true })}
                            className="text-success"
                          >
                            <RotateCcw className="h-4 w-4 mr-1" /> {t("admin.restore") || "Restore"}
                          </Button>
                        )}
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/influencer/${influencer.id}`}>{t("action.view")}</Link>
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {influencer.status !== "Archived" ? (
                              <DropdownMenuItem 
                                onClick={() => archiveInfluencer.mutate({ influencerId: influencer.id })}
                              >
                                <Archive className="h-4 w-4 mr-2" />
                                {t("admin.archive") || "Archive"}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem 
                                onClick={() => archiveInfluencer.mutate({ influencerId: influencer.id, restore: true })}
                              >
                                <RotateCcw className="h-4 w-4 mr-2" />
                                {t("admin.restore") || "Restore"}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="text-destructive"
                              asChild
                            >
                              <Link to={`/influencer/${influencer.id}?tab=admin`}>
                                <Trash2 className="h-4 w-4 mr-2" />
                                {t("admin.delete_permanently") || "Delete permanently"}
                              </Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>

        {/* Bulk Language Dialog */}
        <Dialog open={bulkLanguageOpen} onOpenChange={setBulkLanguageOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("index.bulk_language_title")}</DialogTitle>
              <DialogDescription>
                {t("index.bulk_language_desc")} {selectedIds.length} {t("index.influencers_selected")}.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                <SelectTrigger>
                  <SelectValue placeholder={t("settings.language")} />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_LANGUAGES.map(lang => (
                    <SelectItem key={lang.value} value={lang.value}>
                      {lang.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="default">{t("index.use_platform_default")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBulkLanguageOpen(false)}>
                {t("action.cancel")}
              </Button>
              <Button onClick={handleBulkLanguageApply} disabled={bulkUpdateLanguage.isPending}>
                {bulkUpdateLanguage.isPending ? t("index.applying") : t("index.apply")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Profile Photo Lightbox */}
        <ProfilePhotoLightbox
          open={!!lightboxInfluencer}
          onOpenChange={(open) => !open && setLightboxInfluencer(null)}
          photoUrl={(lightboxInfluencer as any)?.profile_photo_url || null}
          name={lightboxInfluencer?.name || ""}
          handle={lightboxInfluencer?.handle || ""}
          niche={lightboxInfluencer?.niche as NicheType || "Lifestyle"}
        />
      </div>
    </DashboardLayout>
  );
};

export default Index;