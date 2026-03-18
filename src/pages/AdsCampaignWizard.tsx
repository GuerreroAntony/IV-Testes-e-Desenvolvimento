import { useState, useEffect, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, ArrowRight, Sparkles, Users, CheckCircle, 
  Building2, Link as LinkIcon, Loader2,
  AlertCircle, Eye, RefreshCw, Zap, ImageIcon,
  MessageSquare, Hash, Clock, LogOut
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useSimMetrics, formatMetricValue } from "@/hooks/useRealtimeSimMetrics";
import { validateB2CContent, getRemainingFreeGenerations, buildInternalPrompt } from "@/lib/contentValidation";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CampaignPreviewBlock } from "@/components/preview/CampaignPreviewBlock";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { BrandAssetUpload } from "@/components/campaign/BrandAssetUpload";
import { VideoGenerationToggle } from "@/components/wizard/VideoGenerationToggle";

const tierLabels: Record<string, { label: string; color: string }> = {
  micro: { label: "Micro", color: "bg-green-500" },
  medium: { label: "Médio", color: "bg-blue-500" },
  macro: { label: "Macro", color: "bg-purple-500" },
  mega: { label: "Mega", color: "bg-orange-500" },
};

interface GeneratedContent {
  id: string;
  influencer_name: string;
  influencer_photo?: string;
  topic: string;
  hook_a: string;
  hook_b?: string;
  caption_v1: string;
  hashtags: string;
  cta: string;
  media_prompt: string;
  type: string;
  format_type: string;
  visual_asset_url?: string;
  visual_status?: string;
}

interface GenerationProgress {
  stage: 'creating' | 'analyzing' | 'generating' | 'processing' | 'done';
  message: string;
  percent: number;
}

const WIZARD_STORAGE_KEY = 'ads-campaign-wizard-draft';

interface WizardDraft {
  step: number;
  campaignId: string | null;
  formData: {
    companyName: string;
    companyDescription: string;
    campaignPrompt: string;
    links: string[];
    brandLogoUrl: string | null;
    productImages: string[];
    generateVideos?: boolean;
  };
  selectedInfluencers: string[];
  generationCount: number;
}

export default function AdsCampaignWizard() {
  const navigate = useNavigate();
  const { signOut, profile, user } = useCreatorAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isRestoring, setIsRestoring] = useState(true);
  const [hasDraft, setHasDraft] = useState(false);

  // Initialize from localStorage if available
  const [step, setStep] = useState(1);
  const [generationCount, setGenerationCount] = useState(0);

  // Step 4 state
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent[]>([]);
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress>({
    stage: 'creating',
    message: 'Preparando...',
    percent: 0
  });
  const [canRegenerate, setCanRegenerate] = useState(true);
  const [isPollingImages, setIsPollingImages] = useState(false);

  // Form data
  const [formData, setFormData] = useState({
    companyName: "",
    companyDescription: "",
    campaignPrompt: "",
    links: [""],
    brandLogoUrl: null as string | null,
    productImages: [] as string[],
    generateVideos: false,
  });
  const [selectedInfluencers, setSelectedInfluencers] = useState<string[]>([]);

  const { data: influencers, isLoading: influencersLoading, error: influencersError } = useInfluencers();
  const { data: simMetrics } = useSimMetrics();

  // Restore wizard state from localStorage on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem(WIZARD_STORAGE_KEY);
    if (savedDraft) {
      try {
        const draft: WizardDraft = JSON.parse(savedDraft);
        setHasDraft(true);
        
        // Auto-restore if we have a campaignId (user was in step 4)
        if (draft.campaignId) {
          setStep(draft.step);
          setCampaignId(draft.campaignId);
          setFormData({ ...draft.formData, generateVideos: draft.formData.generateVideos ?? false });
          setSelectedInfluencers(draft.selectedInfluencers);
          setGenerationCount(draft.generationCount);
          setCanRegenerate(draft.generationCount < 2);
          
          // Fetch existing content for this campaign
          fetchCampaignContent(draft.campaignId);
        }
      } catch (e) {
        console.error('Failed to parse wizard draft:', e);
        localStorage.removeItem(WIZARD_STORAGE_KEY);
      }
    }
    setIsRestoring(false);
  }, []);

  // Fetch campaign content when restoring
  const fetchCampaignContent = async (campId: string) => {
    try {
      const { data: contentItems, error } = await supabase
        .from("content_items")
        .select(`
          id,
          topic,
          hook_a,
          hook_b,
          caption_v1,
          hashtags,
          cta,
          media_prompt,
          type,
          format_type,
          visual_asset_url,
          visual_status,
          influencers!inner (
            name,
            profile_photo_url
          )
        `)
        .eq("campaign_id", campId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (contentItems && contentItems.length > 0) {
        const displayContent: GeneratedContent[] = contentItems.map((item: any) => ({
          id: item.id,
          influencer_name: item.influencers?.name || 'Influenciador',
          influencer_photo: item.influencers?.profile_photo_url,
          topic: item.topic || '',
          hook_a: item.hook_a || '',
          hook_b: item.hook_b || '',
          caption_v1: item.caption_v1 || '',
          hashtags: item.hashtags || '',
          cta: item.cta || '',
          media_prompt: item.media_prompt || '',
          type: item.type || 'FeedPost',
          format_type: item.format_type || 'StaticPhoto',
          visual_asset_url: item.visual_asset_url || '',
          visual_status: item.visual_status || 'VisualQueued'
        }));
        
        setGeneratedContent(displayContent);
        
        // Check if images are still pending
        const hasPending = displayContent.some(
          c => c.visual_status === 'VisualQueued' || c.visual_status === 'VisualGenerating'
        );
        if (hasPending) {
          setIsPollingImages(true);
        }
        
        updateProgress('done', 'Campanha restaurada!', 100);
      }
    } catch (error) {
      console.error('Failed to fetch campaign content:', error);
    }
  };

  // Save wizard state to localStorage whenever important state changes
  useEffect(() => {
    if (isRestoring) return;
    
    const draft: WizardDraft = {
      step,
      campaignId,
      formData,
      selectedInfluencers,
      generationCount
    };
    
    localStorage.setItem(WIZARD_STORAGE_KEY, JSON.stringify(draft));
  }, [step, campaignId, formData, selectedInfluencers, generationCount, isRestoring]);

  // Clear draft when campaign is finalized
  const clearDraft = () => {
    localStorage.removeItem(WIZARD_STORAGE_KEY);
    setHasDraft(false);
  };

  // Available influencers with metrics - handle RLS/auth errors gracefully
  const availableInfluencers = useMemo(() => {
    if (influencersError || !influencers) {
      // If no access to influencers (RLS blocked), show empty but don't break
      console.log('[AdsCampaignWizard] Could not load influencers:', influencersError?.message || 'no data');
      return [];
    }
    
    // Include both Active and Paused influencers for campaign selection
    // Paused only stops automatic content generation, not campaign availability
    return influencers
      .filter(inf => inf.status === 'Active' || inf.status === 'Paused')
      .map(inf => {
        const metrics = simMetrics?.find(m => m.influencer_id === inf.id);
        return {
          ...inf,
          followers: metrics?.followers_count || 50000,
          reach: metrics?.reach_7d || 15000,
          tier: metrics?.tier || 'medium',
          engagementRate: metrics?.engagement_rate || 4.2,
        };
      });
  }, [influencers, simMetrics, influencersError]);

  const handleAddLink = () => {
    if (formData.links.length < 5) {
      setFormData(prev => ({ ...prev, links: [...prev.links, ""] }));
    }
  };

  const handleLinkChange = (index: number, value: string) => {
    const newLinks = [...formData.links];
    newLinks[index] = value;
    setFormData(prev => ({ ...prev, links: newLinks }));
  };

  const toggleInfluencer = (id: string) => {
    setSelectedInfluencers(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const validateStep1 = () => {
    if (!formData.companyName.trim()) {
      toast.error("Por favor, informe o nome da empresa");
      return false;
    }
    if (!formData.companyDescription.trim()) {
      toast.error("Por favor, descreva seu negócio");
      return false;
    }
    if (!formData.campaignPrompt.trim()) {
      toast.error("Por favor, descreva o que você quer comunicar");
      return false;
    }

    const validation = validateB2CContent(formData.companyDescription, formData.campaignPrompt);
    if (!validation.isValid) {
      setValidationErrors(validation.errors);
      return false;
    }

    setValidationErrors([]);
    return true;
  };

  const validateStep2 = () => {
    if (selectedInfluencers.length === 0) {
      toast.error("Selecione pelo menos um Influenciador Virtual");
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleBack = () => {
    if (step === 4) {
      // Can't go back from generation step
      return;
    }
    if (step > 1) setStep(step - 1);
  };

  const updateProgress = (stage: GenerationProgress['stage'], message: string, percent: number) => {
    setGenerationProgress({ stage, message, percent });
  };

  const handleSubmit = async () => {
    if (generationCount >= 2) {
      toast.error("Você atingiu o limite de gerações gratuitas. Adquira créditos para continuar.");
      return;
    }

    setIsSubmitting(true);
    setStep(4); // Move to generation/preview step

    try {
      updateProgress('creating', 'Criando sua campanha...', 10);
      
      // Build external links array
      const externalLinks = formData.links
        .filter(l => l.trim())
        .map(url => ({ type: 'website', url, label: undefined }));

      // Build internal prompt
      const internalPrompt = buildInternalPrompt(
        formData.companyDescription,
        formData.campaignPrompt,
        [],
        externalLinks
      );

      // Step 1: Create campaign in database
      const { data: campaign, error: campaignError } = await supabase
        .from("campaigns")
        .insert([{
          name: formData.companyName,
          campaign_type: 'B2C',
          brand_type: 'unknown',
          brand_name: formData.companyName,
          brand_description: formData.companyDescription,
          campaign_prompt: formData.campaignPrompt,
          b2c_company_description: formData.companyDescription,
          b2c_company_images: [],
          b2c_external_links: externalLinks,
          b2c_internal_prompt: internalPrompt,
          b2c_content_validated: true,
          b2c_generation_count: 1,
          language: 'pt-BR',
          status: 'Draft',
          use_influencer_in_art: true,
          use_influencer_name_in_text: false,
          posts_per_influencer: 1,
          reels_per_influencer: formData.generateVideos ? 1 : 0,
          stories_enabled: false,
          stories_per_influencer: 0,
          // Brand assets for visual generation
          brand_logo_url: formData.brandLogoUrl,
          brand_product_images: formData.productImages,
        }])
        .select()
        .single();

      if (campaignError) throw campaignError;
      
      setCampaignId(campaign.id);
      updateProgress('creating', 'Campanha criada!', 20);

      // Step 2: Add influencers to campaign
      updateProgress('analyzing', 'Associando influenciadores...', 30);
      
      if (selectedInfluencers.length > 0) {
        const { error: ciError } = await supabase
          .from("campaign_influencers")
          .insert(
            selectedInfluencers.map(influencer_id => ({
              campaign_id: campaign.id,
              influencer_id,
              status: 'pending'
            }))
          );

        if (ciError) throw ciError;
      }

      updateProgress('analyzing', 'Analisando o briefing com Nossa IA...', 40);

      // Step 3: Call generate-campaign function
      updateProgress('generating', 'Gerando conteúdo personalizado...', 50);
      
      const { data: genResult, error: genError } = await supabase.functions.invoke('generate-campaign', {
        body: { campaign_id: campaign.id }
      });

      if (genError) throw genError;

      updateProgress('processing', 'Processando resultados...', 80);

      // Step 4: Fetch generated content
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select(`
          id,
          topic,
          hook_a,
          hook_b,
          caption_v1,
          hashtags,
          cta,
          media_prompt,
          type,
          format_type,
          visual_asset_url,
          visual_status,
          influencer_id,
          influencers!inner (
            name,
            profile_photo_url
          )
        `)
        .eq("campaign_id", campaign.id)
        .order("created_at", { ascending: false });

      if (contentError) throw contentError;

      // Transform content for display
      const displayContent: GeneratedContent[] = (contentItems || []).map((item: any) => ({
        id: item.id,
        influencer_name: item.influencers?.name || 'Influenciador',
        influencer_photo: item.influencers?.profile_photo_url,
        topic: item.topic || '',
        hook_a: item.hook_a || '',
        hook_b: item.hook_b || '',
        caption_v1: item.caption_v1 || '',
        hashtags: item.hashtags || '',
        cta: item.cta || '',
        media_prompt: item.media_prompt || '',
        type: item.type || 'FeedPost',
        format_type: item.format_type || 'StaticPhoto',
        visual_asset_url: item.visual_asset_url || '',
        visual_status: item.visual_status || 'VisualQueued'
      }));

      // Show content immediately while images generate
      setGeneratedContent(displayContent);
      setGenerationCount(prev => prev + 1);
      setCanRegenerate(generationCount < 1);

      updateProgress('processing', 'Iniciando geração de imagens...', 85);
      
      // Trigger visual generation immediately
      try {
        await supabase.functions.invoke('visual-queue-worker');
      } catch (visualError) {
        console.error('Visual trigger error:', visualError);
      }

      // Start polling for images
      setIsPollingImages(true);
      
      updateProgress('done', 'Conteúdo gerado! Imagens serão atualizadas em breve.', 100);
      toast.success(`${displayContent.length} conteúdo(s) gerado(s) com sucesso!`);

    } catch (error) {
      console.error('Campaign generation error:', error);
      toast.error("Erro ao gerar campanha. Por favor, tente novamente.");
      setStep(3); // Go back to confirmation step
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerate = async () => {
    if (!campaignId || !canRegenerate) {
      toast.error("Você já usou todas as gerações gratuitas");
      return;
    }

    setIsSubmitting(true);
    try {
      updateProgress('generating', 'Regenerando conteúdo...', 30);

      // Delete existing content
      await supabase
        .from("content_items")
        .delete()
        .eq("campaign_id", campaignId);

      // Update campaign generation count
      await supabase
        .from("campaigns")
        .update({ b2c_generation_count: generationCount + 1 })
        .eq("id", campaignId);

      // Regenerate
      const { data: genResult, error: genError } = await supabase.functions.invoke('generate-campaign', {
        body: { campaign_id: campaignId }
      });

      if (genError) throw genError;

      updateProgress('processing', 'Processando resultados...', 80);

      // Fetch new content
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select(`
          id,
          topic,
          hook_a,
          hook_b,
          caption_v1,
          hashtags,
          cta,
          media_prompt,
          type,
          format_type,
          influencer_id,
          influencers!inner (
            name,
            profile_photo_url
          )
        `)
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false });

      if (contentError) throw contentError;

      const displayContent: GeneratedContent[] = (contentItems || []).map((item: any) => ({
        id: item.id,
        influencer_name: item.influencers?.name || 'Influenciador',
        influencer_photo: item.influencers?.profile_photo_url,
        topic: item.topic || '',
        hook_a: item.hook_a || '',
        hook_b: item.hook_b || '',
        caption_v1: item.caption_v1 || '',
        hashtags: item.hashtags || '',
        cta: item.cta || '',
        media_prompt: item.media_prompt || '',
        type: item.type || 'FeedPost',
        format_type: item.format_type || 'StaticPhoto',
        visual_status: 'VisualQueued' // New content starts as queued
      }));

      setGeneratedContent(displayContent);
      setGenerationCount(prev => prev + 1);
      setCanRegenerate(false);
      
      // Start polling for images after regeneration
      setIsPollingImages(true);

      updateProgress('done', 'Conteúdo regenerado! Imagens serão atualizadas em breve.', 100);
      toast.success("Conteúdo regenerado com sucesso!");

    } catch (error) {
      console.error('Regeneration error:', error);
      toast.error("Erro ao regenerar conteúdo");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Auto-poll for image updates when images are pending
  useEffect(() => {
    if (!campaignId || !isPollingImages) return;
    
    let pollAttempts = 0;
    const maxAttempts = 60; // 5 minutes max polling (5s * 60)
    
    const pollInterval = setInterval(async () => {
      pollAttempts++;
      
      if (pollAttempts >= maxAttempts) {
        setIsPollingImages(false);
        toast.error("Tempo limite atingido. A imagem pode estar sendo processada em segundo plano.");
        return;
      }
      
      try {
        // Trigger visual worker to process queue
        await supabase.functions.invoke('visual-queue-worker');
        
        // Fetch updated content directly from database
        const { data: updatedContent, error } = await supabase
          .from("content_items")
          .select(`
            id,
            visual_asset_url,
            visual_status,
            topic,
            hook_a,
            caption_v1,
            hashtags,
            cta,
            media_prompt,
            type,
            format_type,
            influencers!inner (
              name,
              profile_photo_url
            )
          `)
          .eq("campaign_id", campaignId);

        if (error) {
          console.error('Polling fetch error:', error);
          return;
        }

        if (updatedContent && updatedContent.length > 0) {
          // Transform to display format
          const updatedDisplay: GeneratedContent[] = updatedContent.map((item: any) => ({
            id: item.id,
            influencer_name: item.influencers?.name || 'Influenciador',
            influencer_photo: item.influencers?.profile_photo_url,
            topic: item.topic || '',
            hook_a: item.hook_a || '',
            hook_b: '',
            caption_v1: item.caption_v1 || '',
            hashtags: item.hashtags || '',
            cta: item.cta || '',
            media_prompt: item.media_prompt || '',
            type: item.type || 'FeedPost',
            format_type: item.format_type || 'StaticPhoto',
            visual_asset_url: item.visual_asset_url || '',
            visual_status: item.visual_status || 'VisualQueued'
          }));
          
          setGeneratedContent(updatedDisplay);
          
          // Check if all images are in final state
          const allDone = updatedDisplay.every(
            c => c.visual_status === 'VisualGenerated' || c.visual_status === 'VisualFailed'
          );
          
          if (allDone) {
            setIsPollingImages(false);
            const successCount = updatedDisplay.filter(c => c.visual_status === 'VisualGenerated').length;
            if (successCount > 0) {
              toast.success(`${successCount} imagem(ns) gerada(s) com sucesso!`);
            }
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 5000); // Poll every 5 seconds
    
    return () => clearInterval(pollInterval);
  }, [campaignId, isPollingImages]); // Removed generatedContent dependency to prevent loops

  const handleFinish = async () => {
    if (!campaignId) {
      toast.error("ID da campanha não encontrado");
      return;
    }

    if (!user?.id) {
      toast.error("Usuário não autenticado");
      return;
    }

    // Ensure user has 'advertiser' role (adds if they don't have it, e.g., a creator creating their first campaign)
    await supabase
      .from("user_roles")
      .upsert({ user_id: user.id, role: "advertiser" }, { onConflict: "user_id,role" });

    // Update campaign with b2c_user_id and set status for approval flow
    const { error } = await supabase
      .from("campaigns")
      .update({
        b2c_user_id: user.id,
        advertiser_approval_status: "pending",
        status: "Draft",
      })
      .eq("id", campaignId);

    if (error) {
      console.error("Error updating campaign:", error);
      toast.error("Erro ao salvar campanha");
      return;
    }

    // Clear draft from localStorage after successful finalization
    clearDraft();
    
    toast.success("Campanha criada! Revise os conteúdos em 'Minhas Campanhas'.");
    navigate("/minhaconta");
  };

  const selectedData = availableInfluencers.filter(inf => selectedInfluencers.includes(inf.id));
  const totalReach = selectedData.reduce((sum, inf) => sum + inf.reach, 0);
  const totalFollowers = selectedData.reduce((sum, inf) => sum + inf.followers, 0);

  // Show loading while restoring draft
  if (isRestoring) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Criar Campanha | Influenciadores Virtuais</title>
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link to="/account" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold">Criar Campanha</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await signOut();
                navigate("/ads");
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </header>

        {/* Progress */}
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4 mb-2">
            {[1, 2, 3, 4].map((s) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s < step ? 'bg-primary text-primary-foreground' :
                  s === step ? 'bg-primary text-primary-foreground' :
                  'bg-muted text-muted-foreground'
                }`}>
                  {s < step ? <CheckCircle className="h-4 w-4" /> : s}
                </div>
                <span className={`text-sm hidden sm:block ${s === step ? 'font-medium' : 'text-muted-foreground'}`}>
                  {s === 1 ? 'Negócio' : s === 2 ? 'Influenciadores' : s === 3 ? 'Confirmar' : 'Preview'}
                </span>
                {s < 4 && <div className="w-8 sm:w-12 h-0.5 bg-border" />}
              </div>
            ))}
          </div>
          <Progress value={(step / 4) * 100} className="h-1" />
        </div>

        {/* Content */}
        <main className="max-w-4xl mx-auto px-4 pb-12">
          {validationErrors.length > 0 && step !== 4 && (
            <Alert variant="destructive" className="mb-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <ul className="list-disc pl-4 space-y-1">
                  {validationErrors.map((error, i) => (
                    <li key={i}>{error}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <AnimatePresence mode="wait">
            {/* Step 1: Business Info */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-primary" />
                      Conte sobre seu negócio
                    </CardTitle>
                    <CardDescription>
                      Quanto mais detalhes, melhor será a campanha gerada pela IA
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Nome da Empresa *
                      </label>
                      <Input
                        value={formData.companyName}
                        onChange={(e) => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                        placeholder="Ex: Padaria do João"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Descrição do Negócio *
                      </label>
                      <Textarea
                        value={formData.companyDescription}
                        onChange={(e) => setFormData(prev => ({ ...prev, companyDescription: e.target.value }))}
                        placeholder="Descreva seu negócio, produtos, serviços, diferenciais..."
                        rows={5}
                      />
                      <p className="text-xs text-muted-foreground mt-1">{formData.companyDescription.length}/2000</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        O que você quer comunicar? *
                      </label>
                      <Textarea
                        value={formData.campaignPrompt}
                        onChange={(e) => setFormData(prev => ({ ...prev, campaignPrompt: e.target.value }))}
                        placeholder="Ex: Quero divulgar minha promoção de inauguração..."
                        rows={4}
                        maxLength={500}
                      />
                      <p className="text-xs text-muted-foreground mt-1">{formData.campaignPrompt.length}/500</p>
                    </div>

                    <Separator />

                    <div>
                      <label className="block text-sm font-medium mb-2">
                        <LinkIcon className="h-4 w-4 inline mr-1" />
                        Links (opcional)
                      </label>
                      <div className="space-y-2">
                        {formData.links.map((link, i) => (
                          <Input
                            key={i}
                            value={link}
                            onChange={(e) => handleLinkChange(i, e.target.value)}
                            placeholder="https://..."
                          />
                        ))}
                        {formData.links.length < 5 && (
                          <Button type="button" variant="outline" size="sm" onClick={handleAddLink}>
                            + Adicionar link
                          </Button>
                        )}
                      </div>
                    </div>

                    <Separator />

                    {/* Brand Assets Upload */}
                    <BrandAssetUpload
                      logoUrl={formData.brandLogoUrl}
                      productImages={formData.productImages}
                      onLogoChange={(url) => setFormData(prev => ({ ...prev, brandLogoUrl: url }))}
                      onProductImagesChange={(urls) => setFormData(prev => ({ ...prev, productImages: urls }))}
                    />

                    <Separator />

                    {/* Video Generation Toggle */}
                    <VideoGenerationToggle
                      generateVideos={formData.generateVideos}
                      onToggle={(enabled) => setFormData(prev => ({ ...prev, generateVideos: enabled }))}
                    />
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Step 2: Select Influencers */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-primary" />
                      Escolha os Influenciadores Virtuais
                    </CardTitle>
                    <CardDescription>
                      Selecione quem vai divulgar sua campanha
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {selectedInfluencers.length > 0 && (
                      <div className="mb-6 p-4 rounded-lg bg-primary/5 border border-primary/20">
                        <p className="text-sm font-medium mb-2">
                          {selectedInfluencers.length} selecionado(s)
                        </p>
                        <div className="flex gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Alcance total: </span>
                            <span className="font-semibold text-primary">{formatMetricValue(totalReach)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Seguidores: </span>
                            <span className="font-semibold">{formatMetricValue(totalFollowers)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {availableInfluencers.map((inf) => {
                        const tierInfo = tierLabels[inf.tier] || tierLabels.micro;
                        const isSelected = selectedInfluencers.includes(inf.id);
                        const initials = inf.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();

                        return (
                          <div
                            key={inf.id}
                            onClick={() => toggleInfluencer(inf.id)}
                            className={`p-4 rounded-lg border cursor-pointer transition-all ${
                              isSelected 
                                ? 'border-primary bg-primary/5' 
                                : 'border-border hover:border-primary/50'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Checkbox checked={isSelected} />
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={inf.profile_photo_url} alt={inf.name} />
                                <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{inf.name}</p>
                                <p className="text-xs text-muted-foreground">@{inf.handle}</p>
                              </div>
                              <Badge className={`${tierInfo.color} text-white text-[10px]`}>
                                {tierInfo.label}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-2 ml-9">
                              <NicheBadge niche={inf.niche} className="text-[10px]" />
                              <span className="text-xs text-muted-foreground">
                                {formatMetricValue(inf.followers)} seg.
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Step 3: Confirm with Preview */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="grid lg:grid-cols-2 gap-6">
                  {/* Left Column - Summary */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-primary" />
                        Resumo da Campanha
                      </CardTitle>
                      <CardDescription>
                        Revise os dados antes de gerar sua campanha
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="p-4 rounded-lg bg-muted/50">
                        <h4 className="font-medium mb-2">{formData.companyName}</h4>
                        <p className="text-sm text-muted-foreground line-clamp-3">{formData.companyDescription}</p>
                      </div>

                      <div className="p-4 rounded-lg bg-muted/50">
                        <h4 className="font-medium mb-2">Objetivo da campanha</h4>
                        <p className="text-sm text-muted-foreground">{formData.campaignPrompt}</p>
                      </div>

                      <Separator />

                      <div>
                        <h4 className="font-medium mb-3">Influenciadores Virtuais selecionados</h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedData.map((inf) => {
                            const initials = inf.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
                            return (
                              <div key={inf.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={inf.profile_photo_url} alt={inf.name} />
                                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                                </Avatar>
                                <span className="text-sm">{inf.name}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
                        <div>
                          <p className="text-sm text-muted-foreground">Alcance estimado</p>
                          <p className="text-2xl font-bold text-primary">{formatMetricValue(totalReach)}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Influenciadores</p>
                          <p className="text-2xl font-bold">{selectedInfluencers.length}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4 text-primary" />
                          <span className="text-sm">Gerações gratuitas restantes:</span>
                        </div>
                        <Badge variant={getRemainingFreeGenerations(generationCount) > 0 ? "default" : "destructive"}>
                          {getRemainingFreeGenerations(generationCount)}/2
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Right Column - Visual Preview with Real AI Content */}
                  <CampaignPreviewBlock
                    selectedInfluencers={selectedData.map(inf => ({
                      id: inf.id,
                      name: inf.name,
                      handle: inf.handle,
                      profile_photo_url: inf.profile_photo_url,
                      niche: inf.niche,
                      followers: inf.followers,
                      tier: inf.tier
                    }))}
                    companyName={formData.companyName}
                    companyDescription={formData.companyDescription}
                    campaignPrompt={formData.campaignPrompt}
                    postsPerInfluencer={1}
                    showPricing={true}
                  />
                </div>
              </motion.div>
            )}

            {/* Step 4: Generation & Preview */}
            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                {/* Generation Progress */}
                {isSubmitting && (
                  <Card>
                    <CardContent className="py-8">
                      <div className="flex flex-col items-center text-center space-y-4">
                        <div className="relative">
                          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                            <Loader2 className="h-8 w-8 text-primary animate-spin" />
                          </div>
                          <div className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                            <Zap className="h-3 w-3 text-white" />
                          </div>
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg">{generationProgress.message}</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            Nossa IA está criando conteúdo personalizado para sua marca
                          </p>
                        </div>
                        <Progress value={generationProgress.percent} className="w-full max-w-md h-2" />
                        <p className="text-xs text-muted-foreground">
                          {generationProgress.percent}% completo
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Generated Content Preview */}
                {!isSubmitting && generatedContent.length > 0 && (
                  <>
                    <Card>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="flex items-center gap-2">
                              <Eye className="h-5 w-5 text-primary" />
                              Preview do Conteúdo Gerado
                            </CardTitle>
                            <CardDescription>
                              Veja como ficou o conteúdo criado pela IA para sua campanha
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="gap-1">
                              <Sparkles className="h-3 w-3" />
                              {generatedContent.length} conteúdo(s)
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        {generatedContent.map((content, index) => (
                          <motion.div
                            key={content.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="border rounded-lg overflow-hidden"
                          >
                            {/* Header with influencer info */}
                            <div className="bg-muted/50 p-4 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-10 w-10">
                                  <AvatarImage src={content.influencer_photo} alt={content.influencer_name} />
                                  <AvatarFallback className="bg-primary/10 text-primary">
                                    {content.influencer_name.substring(0, 2).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="font-medium">{content.influencer_name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {content.type === 'Story' ? 'Story' : 'Feed Post'}
                                  </p>
                                </div>
                              </div>
                              <Badge variant="secondary">
                                {content.format_type}
                              </Badge>
                            </div>

                            {/* Content body */}
                            <div className="p-4 space-y-4">
                              {/* Generated Image Preview */}
                              <div className="relative">
                                {content.visual_asset_url && content.visual_status === 'VisualGenerated' ? (
                                  <div className="rounded-lg overflow-hidden border bg-muted">
                                    <img 
                                      src={content.visual_asset_url} 
                                      alt={content.topic}
                                      className="w-full h-auto max-h-[400px] object-contain"
                                    />
                                  </div>
                                ) : (
                                  <div className="rounded-lg border bg-muted/50 p-8 flex flex-col items-center justify-center gap-3">
                                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                                      {content.visual_status === 'VisualGenerating' ? (
                                        <Loader2 className="h-6 w-6 text-primary animate-spin" />
                                      ) : (
                                        <ImageIcon className="h-6 w-6 text-primary" />
                                      )}
                                    </div>
                                    <div className="text-center">
                                      <p className="text-sm font-medium">
                                        {content.visual_status === 'VisualGenerating' 
                                          ? 'Gerando imagem...' 
                                          : content.visual_status === 'VisualQueued'
                                          ? 'Na fila de geração'
                                          : 'Imagem pendente'}
                                      </p>
                                      <p className="text-xs text-muted-foreground mt-1">
                                        A imagem será gerada automaticamente em alguns minutos
                                      </p>
                                    </div>
                                    {content.visual_status === 'VisualQueued' && (
                                      <Badge variant="outline" className="gap-1">
                                        <Sparkles className="h-3 w-3" />
                                        Na fila
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Topic */}
                              {content.topic && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                                    Tema
                                  </p>
                                  <p className="text-sm font-medium">{content.topic}</p>
                                </div>
                              )}

                              {/* Hooks */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {content.hook_a && (
                                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                                    <p className="text-xs font-medium text-green-600 mb-1 flex items-center gap-1">
                                      <MessageSquare className="h-3 w-3" />
                                      Hook A
                                    </p>
                                    <p className="text-sm">{content.hook_a}</p>
                                  </div>
                                )}
                                {content.hook_b && (
                                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                                    <p className="text-xs font-medium text-blue-600 mb-1 flex items-center gap-1">
                                      <MessageSquare className="h-3 w-3" />
                                      Hook B
                                    </p>
                                    <p className="text-sm">{content.hook_b}</p>
                                  </div>
                                )}
                              </div>

                              {/* Caption */}
                              {content.caption_v1 && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                                    Legenda
                                  </p>
                                  <p className="text-sm whitespace-pre-wrap">{content.caption_v1}</p>
                                </div>
                              )}

                              {/* Hashtags */}
                              {content.hashtags && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1 flex items-center gap-1">
                                    <Hash className="h-3 w-3" />
                                    Hashtags
                                  </p>
                                  <p className="text-sm text-primary">{content.hashtags}</p>
                                </div>
                              )}

                              {/* CTA */}
                              {content.cta && (
                                <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                                  <p className="text-xs font-medium text-primary mb-1">Call to Action</p>
                                  <p className="text-sm font-medium">{content.cta}</p>
                                </div>
                              )}

                              {/* Media Prompt - hidden from user */}
                            </div>
                          </motion.div>
                        ))}
                      </CardContent>
                    </Card>

                    {/* Tokens / Credits Info */}
                    <Card>
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <span className="text-sm">Gerações utilizadas:</span>
                          </div>
                          <Badge variant={canRegenerate ? "default" : "secondary"}>
                            {generationCount}/2 gratuitas
                          </Badge>
                        </div>
                        {canRegenerate && (
                          <p className="text-xs text-muted-foreground mt-2">
                            Você pode regenerar o conteúdo mais uma vez gratuitamente.
                          </p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3">
                      {/* Polling indicator */}
                      {isPollingImages && (
                        <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 border border-primary/20 text-sm">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span>Gerando imagens automaticamente...</span>
                          <Clock className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                      {canRegenerate && (
                        <Button
                          variant="outline"
                          onClick={handleRegenerate}
                          disabled={isSubmitting || isPollingImages}
                          className="flex-1"
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Regenerar Conteúdo
                        </Button>
                      )}
                      <Button
                        onClick={handleFinish}
                        className="flex-1 bg-gradient-to-r from-primary to-purple-600"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Finalizar Campanha
                      </Button>
                    </div>
                  </>
                )}

                {/* Error state */}
                {!isSubmitting && generatedContent.length === 0 && (
                  <Card>
                    <CardContent className="py-8">
                      <div className="flex flex-col items-center text-center space-y-4">
                        <AlertCircle className="h-12 w-12 text-destructive" />
                        <div>
                          <h3 className="font-semibold">Nenhum conteúdo gerado</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            Houve um problema ao gerar o conteúdo. Por favor, tente novamente.
                          </p>
                        </div>
                        <Button onClick={() => setStep(3)}>
                          <ArrowLeft className="h-4 w-4 mr-2" />
                          Voltar e tentar novamente
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation Buttons - Only show for steps 1-3 */}
          {step < 4 && (
            <div className="flex items-center justify-between mt-8">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={step === 1}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>

              {step < 3 ? (
                <Button onClick={handleNext}>
                  Próximo
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="bg-gradient-to-r from-primary to-purple-600"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Gerando campanha...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Gerar Campanha com Nossa IA
                    </>
                  )}
                </Button>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
