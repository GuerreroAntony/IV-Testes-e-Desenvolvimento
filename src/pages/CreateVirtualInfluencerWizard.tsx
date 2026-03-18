import { useState, useCallback, useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { 
  Wand2, 
  Upload, 
  ArrowRight, 
  ArrowLeft, 
  User, 
  Sparkles,
  CheckCircle2,
  Calendar,
  Zap,
  Rocket,
  Clock,
  Image as ImageIcon,
  AlertCircle,
  LogIn,
  LogOut
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getActiveNiches } from "@/lib/niches";
import { resolveTimezoneFromLanguage, resolvePostingWindow } from "@/lib/timezoneUtils";
import { normalizeHandle } from "@/lib/handleUtils";
import { NicheType } from "@/types/database";

import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { useEnsureRole } from "@/hooks/useEnsureRole";
import { InfluencerPreviewBlock } from "@/components/preview/InfluencerPreviewBlock";
import { VoiceSelectionStep, VoiceConfig } from "@/components/wizard/VoiceSelectionStep";

type SubscriptionPlan = "basic" | "intermediate" | "advanced";
type AnchorPhotoMode = "upload" | "generate" | null;

type Gender = "female" | "male" | "";

interface PersonaData {
  name: string;
  handle: string;
  niche: NicheType | "";
  gender: Gender;
  description: string;
  tone: string;
  mainTopics: string;
  contentLimits: string;
  dontList: string; // O que NÃO fazer/falar/postar
}

interface IdentityImage {
  url: string;
  similarity_score?: number;
}

interface WizardState {
  step: number;
  anchorPhotoUrl: string | null;
  anchorPhotoFile: File | null;
  anchorPhotoMode: AnchorPhotoMode;
  userDescription: string;
  persona: PersonaData;
  subscriptionPlan: SubscriptionPlan | null;
  isGenerating: boolean;
  isCreating: boolean;
  suggestedName: string;
  isLoadingSuggestion: boolean;
  isGeneratingPhoto: boolean;
  hasInstagram: boolean | null;
  hasScrolledPersona: boolean;
  originalGeneratedDescription: string;
  isPersonaModified: boolean;
  voiceConfig: VoiceConfig | null;
  // Identity pack
  identityImages: IdentityImage[];
  isGeneratingIdentity: boolean;
  tempInfluencerId: string | null; // Temp ID for identity generation before full creation
}

const SUBSCRIPTION_TIERS = [
  {
    id: "basic" as SubscriptionPlan,
    name: "Starter",
    campaignShare: 40,
    popular: false,
    color: "text-blue-500",
    foto: {
      label: "(Foto/Imagem)",
      weeklyPosts: 3,
      weeklyStories: 3,
      monthlyPosts: 12,
      monthlyStories: 12,
      price: "R$ 149",
    },
    video: {
      label: "(Vídeo/Reels)",
      monthlyVideos: 10,
      price: "R$ 1200",
    },
    pacote: {
      label: "Pacote completo",
      sublabel: "Starter Foto/Imagem + Vídeo",
      price: "R$ 1349",
    },
  },
  {
    id: "intermediate" as SubscriptionPlan,
    name: "Growth",
    campaignShare: 45,
    popular: true,
    color: "text-amber-500",
    foto: {
      label: "(Foto/Imagem)",
      weeklyPosts: 5,
      weeklyStories: 5,
      monthlyPosts: 20,
      monthlyStories: 20,
      price: "R$ 299",
    },
    video: {
      label: "(Vídeo/Reels)",
      monthlyVideos: 20,
      price: "R$ 1900",
    },
    pacote: {
      label: "Pacote completo",
      sublabel: "Growth Foto/Imagem + Vídeo",
      price: "R$ 2199",
    },
  },
  {
    id: "advanced" as SubscriptionPlan,
    name: "Pro",
    campaignShare: 50,
    popular: false,
    color: "text-primary",
    foto: {
      label: "(Foto/Imagem)",
      weeklyPosts: 7,
      weeklyStories: 7,
      monthlyPosts: 30,
      monthlyStories: 30,
      price: "R$ 399",
    },
    video: {
      label: "(Vídeo/Reels)",
      monthlyVideos: 30,
      price: "R$ 2600",
    },
    pacote: {
      label: "Pacote completo",
      sublabel: "Pro Foto/Imagem + Vídeo",
      price: "R$ 2999",
    },
  },
];

const STEPS = [
  { id: 1, title: "Persona" },
  { id: 2, title: "Foto Âncora" },
  { id: 3, title: "Voz" },
  { id: 4, title: "Plano de Vida" },
  { id: 5, title: "Pré-visualização" },
  { id: 6, title: "Ativação" },
];

const WIZARD_STORAGE_KEY = "influencer-wizard-draft";

// Fields that should NOT be persisted (transient state)
const TRANSIENT_FIELDS = [
  "isGenerating",
  "isCreating", 
  "isLoadingSuggestion",
  "isGeneratingPhoto",
  "isGeneratingIdentity",
  "anchorPhotoFile", // File objects cannot be serialized
  "tempInfluencerId", // Temporary ID should not persist
];

const getInitialState = (): WizardState => ({
  step: 1,
  anchorPhotoUrl: null,
  anchorPhotoFile: null,
  anchorPhotoMode: null,
  userDescription: "",
  persona: {
    name: "",
    handle: "",
    niche: "",
    gender: "",
    description: "",
    tone: "",
    mainTopics: "",
    contentLimits: "",
    dontList: "",
  },
  subscriptionPlan: null,
  isGenerating: false,
  isCreating: false,
  suggestedName: "",
  isLoadingSuggestion: false,
  isGeneratingPhoto: false,
  hasInstagram: null,
  hasScrolledPersona: false,
  originalGeneratedDescription: "",
  isPersonaModified: false,
  voiceConfig: null,
  identityImages: [],
  isGeneratingIdentity: false,
  tempInfluencerId: null,
});

const loadSavedState = (): WizardState => {
  try {
    const saved = localStorage.getItem(WIZARD_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Merge with initial state to ensure all fields exist
      return { ...getInitialState(), ...parsed };
    }
  } catch (e) {
    console.warn("Failed to load wizard draft:", e);
  }
  return getInitialState();
};

export default function CreateVirtualInfluencerWizard() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading: authLoading, signOut } = useCreatorAuth();
  const [state, setState] = useState<WizardState>(loadSavedState);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  const niches = getActiveNiches();

  // Check if we restored a draft on mount
  useEffect(() => {
    const saved = localStorage.getItem(WIZARD_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.persona?.name || parsed.userDescription) {
          setHasRestoredDraft(true);
          toast.success("Rascunho recuperado! Continuando de onde você parou.");
        }
      } catch (e) {
        // Ignore
      }
    }
  }, []);

  // Save state to localStorage whenever it changes (debounced effect)
  useEffect(() => {
    const saveTimer = setTimeout(() => {
      try {
        // Create a copy without transient fields
        const toSave = { ...state };
        TRANSIENT_FIELDS.forEach(field => {
          delete (toSave as Record<string, unknown>)[field];
        });
        localStorage.setItem(WIZARD_STORAGE_KEY, JSON.stringify(toSave));
      } catch (e) {
        console.warn("Failed to save wizard draft:", e);
      }
    }, 500); // Debounce by 500ms

    return () => clearTimeout(saveTimer);
  }, [state]);

  // Clear draft when wizard is completed
  const clearDraft = useCallback(() => {
    localStorage.removeItem(WIZARD_STORAGE_KEY);
  }, []);

  const updateState = useCallback((updates: Partial<WizardState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  const updatePersona = useCallback((updates: Partial<PersonaData>) => {
    setState(prev => ({ ...prev, persona: { ...prev.persona, ...updates } }));
  }, []);

  // Generate a unique name suggestion based on gender
  const generateNameSuggestion = useCallback(async (gender: Gender) => {
    if (!gender) return;
    
    updateState({ isLoadingSuggestion: true });
    
    try {
      // Fetch existing names to avoid duplicates
      const { data: existingInfluencers } = await supabase
        .from("influencers")
        .select("name")
        .is("deleted_at", null);
      
      const existingNames = new Set(
        (existingInfluencers || []).map(i => i.name.toLowerCase())
      );

      // Brazilian first names pool separated by gender
      const femaleFirstNames = [
        "Ana", "Beatriz", "Camila", "Daniela", "Eduarda", "Fernanda", "Gabriela", "Helena",
        "Isabela", "Julia", "Larissa", "Marina", "Natália", "Olivia", "Patricia", "Rafaela",
        "Sofia", "Tatiana", "Valentina", "Vitória", "Bruna", "Carolina", "Amanda", "Letícia",
        "Mariana", "Bianca", "Juliana", "Raquel", "Renata", "Vanessa"
      ];
      
      const maleFirstNames = [
        "Lucas", "Gabriel", "Pedro", "Rafael", "Matheus", "Gustavo", "Felipe", "Bruno",
        "Leonardo", "Diego", "André", "Thiago", "Marcelo", "Rodrigo", "Fernando", "Ricardo",
        "Eduardo", "Daniel", "Henrique", "Vinicius", "Carlos", "João", "Marcos", "Paulo",
        "Victor", "Alexandre", "Caio", "Guilherme", "Igor", "Leandro"
      ];
      
      const lastNames = [
        "Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Ferreira",
        "Rodrigues", "Almeida", "Nascimento", "Carvalho", "Araújo", "Ribeiro", "Gomes",
        "Martins", "Rocha", "Barbosa", "Monteiro", "Cardoso", "Correia", "Dias", "Nunes",
        "Moreira", "Vieira", "Campos", "Mendes", "Freitas", "Andrade", "Castro"
      ];

      const firstNames = gender === "female" ? femaleFirstNames : maleFirstNames;

      // Try to find a unique combination
      let attempts = 0;
      let suggestedName = "";
      
      while (attempts < 50) {
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const candidate = `${firstName} ${lastName}`;
        
        if (!existingNames.has(candidate.toLowerCase())) {
          suggestedName = candidate;
          break;
        }
        attempts++;
      }

      // If still no unique name, just use a random combination
      if (!suggestedName) {
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        suggestedName = `${firstName} ${lastName}`;
      }

      updateState({ suggestedName });
      updatePersona({ name: suggestedName });
    } catch (error) {
      console.error("Error generating name suggestion:", error);
    } finally {
      updateState({ isLoadingSuggestion: false });
    }
  }, [updateState, updatePersona]);

  // Handle gender change - automatically generate name suggestion
  const handleGenderChange = useCallback((gender: Gender) => {
    updatePersona({ gender, name: "" });
    updateState({ suggestedName: "" });
    if (gender) {
      generateNameSuggestion(gender);
    }
  }, [updatePersona, updateState, generateNameSuggestion]);

  // Generate name suggestion when entering persona step with gender selected
  useEffect(() => {
    if (state.step === 1 && !state.suggestedName && state.persona.gender) {
      generateNameSuggestion(state.persona.gender);
    }
  }, [state.step, state.suggestedName, state.persona.gender, generateNameSuggestion]);

  // Generate identity pack from anchor photo (for preview)
  const generateIdentityPack = useCallback(async (anchorUrl: string) => {
    if (!state.persona.name || !state.persona.niche) {
      console.log("[Wizard] Cannot generate identity pack without name/niche");
      return;
    }

    updateState({ isGeneratingIdentity: true, identityImages: [] });

    try {
      console.log("[Wizard] Generating identity pack preview...");
      
      const { data, error } = await supabase.functions.invoke("build-identity-pack", {
        body: { 
          influencerId: "preview", // Special ID for preview mode
          anchorPhotoUrl: anchorUrl,
          gender: state.persona.gender === "female" ? "Female" : state.persona.gender === "male" ? "Male" : null,
          niche: state.persona.niche,
          name: state.persona.name,
          previewMode: true, // Flag to indicate this is just for preview
          maxVariations: 4, // Generate fewer for preview
        },
      });

      if (error) {
        console.error("[Wizard] Identity pack error:", error);
        toast.error("Erro ao gerar variações. Continuando sem elas.");
        return;
      }

      if (data?.variations && Array.isArray(data.variations)) {
        const images: IdentityImage[] = data.variations.map((v: any) => ({
          url: typeof v === 'string' ? v : v.url,
          similarity_score: typeof v === 'object' ? v.similarity_score : undefined,
        }));
        
        updateState({ identityImages: images });
        console.log(`[Wizard] Generated ${images.length} identity variations`);
        toast.success(`${images.length} variações geradas com sucesso!`);
      }
    } catch (error) {
      console.error("[Wizard] Error generating identity pack:", error);
      // Don't show error toast - just continue without variations
    } finally {
      updateState({ isGeneratingIdentity: false });
    }
  }, [state.persona, updateState]);

  // Handle anchor photo upload - direct use (no cropping)
  const handlePhotoUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecione uma imagem válida");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 10MB");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    updateState({ 
      anchorPhotoUrl: objectUrl, 
      anchorPhotoFile: file,
      identityImages: [], // Clear old variations
    });
    toast.success("Foto carregada com sucesso!");
    
    // Generate identity variations in background
    // Note: For uploaded files, we need to upload to storage first
    // This will be done when generating the preview
  }, [updateState]);

  // Generate anchor photo with AI
  const handleGenerateAnchorPhoto = useCallback(async () => {
    if (!state.persona.name || !state.persona.niche) {
      toast.error("Persona incompleta para gerar foto");
      return;
    }

    updateState({ isGeneratingPhoto: true, identityImages: [] });

    try {
      const { data, error } = await supabase.functions.invoke("generate-profile-photo", {
        body: { 
          name: state.persona.name,
          niche: state.persona.niche,
          description: state.persona.description,
          gender: null, // Will be inferred from name
        },
      });

      if (error) throw error;

      if (data?.image_url) {
        // Fetch the image and convert to File
        const response = await fetch(data.image_url);
        const blob = await response.blob();
        const file = new File([blob], "anchor-generated.jpg", { type: "image/jpeg" });
        
        updateState({ 
          anchorPhotoUrl: data.image_url,
          anchorPhotoFile: file,
        });
        toast.success("Foto gerada com sucesso!");
        
        // Generate identity variations for this AI-generated photo
        generateIdentityPack(data.image_url);
      }
    } catch (error) {
      console.error("Error generating anchor photo:", error);
      toast.error("Erro ao gerar foto. Tente novamente.");
    } finally {
      updateState({ isGeneratingPhoto: false });
    }
  }, [state.persona, updateState, generateIdentityPack]);

  // Generate persona with AI
  const handleGeneratePersona = useCallback(async () => {
    if (!state.persona.gender) {
      toast.error("Por favor, selecione o gênero");
      return;
    }
    if (!state.persona.name) {
      toast.error("Por favor, defina um nome para o influenciador");
      return;
    }
    if (!state.persona.niche) {
      toast.error("Por favor, selecione uma categoria");
      return;
    }

    updateState({ isGenerating: true, hasScrolledPersona: false, hasInstagram: null, isPersonaModified: false });

    try {
      const { data, error } = await supabase.functions.invoke("generate-user-influencer-persona", {
        body: { 
          niche: state.persona.niche,
          name: state.persona.name,
          gender: state.persona.gender,
          description: state.userDescription || undefined,
        },
      });

      if (error) throw error;

      const generatedDescription = data.description || "";

      // Preserve the user's chosen name, only update other fields
      updatePersona({
        handle: data.handle || "",
        niche: data.niche || state.persona.niche,
        description: generatedDescription,
        tone: data.tone || "",
        mainTopics: data.mainTopics || "",
        contentLimits: data.contentLimits || "",
        dontList: data.dontList || data.dont_list || "",
      });

      // Update the description field with the generated description and save original
      updateState({ 
        userDescription: generatedDescription,
        originalGeneratedDescription: generatedDescription,
        isPersonaModified: false,
      });

      toast.success("Persona gerada com sucesso!");
    } catch (error) {
      console.error("Error generating persona:", error);
      toast.error("Erro ao gerar persona. Tente novamente.");
    } finally {
      updateState({ isGenerating: false });
    }
  }, [state.persona.niche, state.persona.name, state.persona.gender, state.userDescription, updateState, updatePersona]);

  // Upload anchor photo to storage
  const uploadAnchorPhoto = useCallback(async (influencerId: string): Promise<string | null> => {
    if (!state.anchorPhotoFile) return null;

    const fileExt = state.anchorPhotoFile.name.split(".").pop();
    const fileName = `${influencerId}/anchor.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("visual-assets")
      .upload(fileName, state.anchorPhotoFile, { upsert: true });

    if (uploadError) {
      console.error("Error uploading anchor photo:", uploadError);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("visual-assets")
      .getPublicUrl(fileName);

    return publicUrl;
  }, [state.anchorPhotoFile]);

  // Create the influencer
  const handleCreateInfluencer = useCallback(async () => {
    if (!state.persona.name || !state.persona.niche || !state.subscriptionPlan) {
      toast.error("Dados incompletos para criação");
      return;
    }

    // Check if user is authenticated
    if (!user) {
      toast.error("Você precisa estar logado para criar um influenciador");
      navigate("/creator/auth", { state: { from: "/ads/create-influencer" } });
      return;
    }

    updateState({ isCreating: true });

    try {
      const normalizedHandle = normalizeHandle(state.persona.handle || state.persona.name);
      const language = "pt-BR";
      const timezone = resolveTimezoneFromLanguage(language);
      const postingWindow = resolvePostingWindow("FeedPost");

      // Map subscription plan to posting frequency
      const frequencyMap: Record<SubscriptionPlan, "Daily" | "5xWeek" | "3xWeek"> = {
        basic: "3xWeek", // Will be 1x/week via content_decision_rules
        intermediate: "3xWeek",
        advanced: "Daily",
      };

      // Create the influencer with created_by set to current user
      const { data: influencer, error: createError } = await supabase
        .from("influencers")
        .insert({
          name: state.persona.name,
          handle: normalizedHandle,
          niche: state.persona.niche as NicheType,
          gender: state.persona.gender || null,
          tone: state.persona.tone || null,
          language,
          timezone,
          posting_frequency: frequencyMap[state.subscriptionPlan],
          status: "Paused", // Start paused until approved
          risk_level: "Low",
          posting_window_start: postingWindow.start,
          posting_window_end: postingWindow.end,
          profile_photo_status: "None",
          identity_pack_status: "None",
          owner_type: "user_created",
          subscription_plan: state.subscriptionPlan,
          subscription_status: "pending_approval",
          user_description: state.userDescription || state.persona.description,
          created_by: user.id, // Link to the authenticated user
        })
        .select()
        .single();

      if (createError) throw createError;

      // Upload anchor photo
      let uploadedPhotoUrl: string | null = null;
      if (state.anchorPhotoFile) {
        console.log("[Wizard] Uploading anchor photo...", state.anchorPhotoFile.name);
        uploadedPhotoUrl = await uploadAnchorPhoto(influencer.id);
        if (uploadedPhotoUrl) {
          console.log("[Wizard] Anchor photo uploaded:", uploadedPhotoUrl);
          // Update photo URLs but NOT identity_pack_status (backend controls that)
          await supabase
            .from("influencers")
            .update({
              profile_photo_url: uploadedPhotoUrl,
              profile_photo_status: "Ready",
              identity_reference_url: uploadedPhotoUrl,
              anchor_images: [{ url: uploadedPhotoUrl, type: "anchor", uploaded_at: new Date().toISOString() }],
            })
            .eq("id", influencer.id);
        } else {
          console.warn("[Wizard] Failed to upload anchor photo");
        }
      } else {
        console.log("[Wizard] No anchor photo file to upload");
      }

      // === CRITICAL: Trigger build-identity-pack with idempotency guard ===
      // Fetch current identity_pack_status to check if we should invoke
      const { data: currentInfluencer } = await supabase
        .from("influencers")
        .select("identity_pack_status")
        .eq("id", influencer.id)
        .single();

      const currentStatus = currentInfluencer?.identity_pack_status;
      
      // Guard: Only invoke if status is NOT already "Ready" or "Generating"
      if (!["Ready", "Generating"].includes(currentStatus || "")) {
        console.log("[Wizard] Invoking build-identity-pack", {
          influencerId: influencer.id,
          mode: uploadedPhotoUrl ? "upload" : "ai",
          currentStatus,
        });

        // Identity Pack generation removed - anchor photo is sufficient
        console.log("[Wizard] Anchor photo set, skipping identity pack generation (deprecated)");
      } else {
        console.log("[Wizard] Anchor already set, status:", currentStatus);
      }

      // Create persona record with all fields from wizard
      const { error: personaError } = await supabase.from("personas").insert({
        influencer_id: influencer.id,
        bio: state.persona.description,
        voice_style: state.persona.tone,
        content_pillars: state.persona.mainTopics ? [{ name: state.persona.mainTopics }] : null,
        forbidden_topics: state.persona.contentLimits,
        dont_list: state.persona.dontList || null,
        language,
      });

      if (personaError) {
        console.error("[Wizard] Error creating persona:", personaError);
      }

      // Create content decision rules based on plan
      const weeklyContentMap: Record<SubscriptionPlan, number> = {
        basic: 1,
        intermediate: 3,
        advanced: 7,
      };

      await supabase.from("content_decision_rules").insert({
        influencer_id: influencer.id,
        is_active: true,
        feed_posts_per_week: weeklyContentMap[state.subscriptionPlan],
      });

      // Create safety rules
      await supabase.from("safety_rules").insert({
        influencer_id: influencer.id,
      });

      // Log the creation
      await supabase.from("activity_logs").insert({
        influencer_id: influencer.id,
        event_type: "Published",
        message: `User-created influencer submitted for approval: ${influencer.name}`,
        payload: {
          action: "user_influencer_created",
          subscription_plan: state.subscriptionPlan,
          owner_type: "user_created",
        },
      });

      // Ensure user has 'creator' role (adds if they don't have it, e.g., an advertiser creating their first influencer)
      await supabase
        .from("user_roles")
        .upsert({ user_id: user.id, role: "creator" }, { onConflict: "user_id,role" });

      clearDraft(); // Clear saved draft on success
      toast.success("Influenciador Virtual criado com sucesso!");
      updateState({ step: 6 });
    } catch (error: any) {
      console.error("Error creating influencer:", error);
      toast.error(error.message || "Erro ao criar influenciador");
    } finally {
      updateState({ isCreating: false });
    }
  }, [state, updateState, uploadAnchorPhoto]);

  const canProceed = useCallback((): boolean => {
    switch (state.step) {
      case 1:
        // Persona step - need gender, name, niche, handle decision, and description
        // Must have scrolled through persona fields to continue
        const hasRequiredFields = !!(state.persona.gender && state.persona.name && state.persona.niche);
        const hasHandleDecision = state.hasInstagram !== null && !!state.persona.handle;
        const hasDescription = !!(state.persona.description || state.userDescription);
        return hasRequiredFields && hasHandleDecision && hasDescription && state.hasScrolledPersona;
      case 2:
        // Anchor photo step - either uploaded WITH file or will be generated
        // If upload mode, must have the actual file (not just URL from draft)
        if (state.anchorPhotoMode === "upload") {
          return state.anchorPhotoUrl !== null && state.anchorPhotoFile !== null;
        }
        return state.anchorPhotoMode === "generate";
      case 3:
        // Voice step - voice config must be set (including "skip" option)
        return state.voiceConfig !== null;
      case 4:
        // Plan step
        return state.subscriptionPlan !== null;
      case 5:
        // Preview step - always can proceed (has confirm button)
        return true;
      default:
        return false;
    }
  }, [state]);

  const nextStep = useCallback(() => {
    if (canProceed() && state.step < 6) {
      updateState({ step: state.step + 1 });
    }
  }, [canProceed, state.step, updateState]);

  const prevStep = useCallback(() => {
    if (state.step > 1) {
      updateState({ step: state.step - 1 });
    }
  }, [state.step, updateState]);

  // Render step content
  const renderStep = () => {
    switch (state.step) {
      case 1:
        // PERSONA STEP - Unified flow
        return (
          <div className="space-y-6 max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground">Crie seu Influenciador Virtual</h2>
              <p className="text-muted-foreground mt-2">
                Preencha os campos abaixo. Use nossa IA para gerar a descrição ou escreva você mesmo.
              </p>
              {hasRestoredDraft && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <Badge variant="outline" className="text-primary border-primary/50">
                    Rascunho restaurado
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      clearDraft();
                      setState(getInitialState());
                      setHasRestoredDraft(false);
                      toast.info("Rascunho descartado. Começando do zero.");
                    }}
                  >
                    Descartar e começar do zero
                  </Button>
                </div>
              )}
            </div>
                {/* Step 1: Gender Selection */}
                <div className="space-y-3">
                  <Label>Gênero *</Label>
                  <Select 
                    value={state.persona.gender} 
                    onValueChange={(value) => handleGenderChange(value as Gender)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione o gênero" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="female">Feminino</SelectItem>
                      <SelectItem value="male">Masculino</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Step 2: Name */}
                <div className="space-y-3">
                  <Label>Nome do Influenciador *</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder={state.persona.gender ? "Nome completo do influenciador" : "Selecione o gênero primeiro"}
                      value={state.persona.name}
                      onChange={(e) => updatePersona({ name: e.target.value })}
                      className="flex-1"
                      disabled={!state.persona.gender}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => generateNameSuggestion(state.persona.gender)}
                      disabled={state.isLoadingSuggestion || !state.persona.gender}
                      title="Gerar nova sugestão"
                      className="border-primary/50 text-primary hover:bg-primary/10 hover:text-primary"
                    >
                      {state.isLoadingSuggestion ? (
                        <Sparkles className="h-4 w-4 animate-spin" />
                      ) : (
                        <Wand2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  {state.suggestedName && state.persona.name === state.suggestedName && (
                    <p className="text-xs text-primary flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Sugestão única (não existe na nossa base)
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {state.persona.gender 
                      ? "Sugerimos um nome único. Você pode editar ou gerar outra sugestão."
                      : "Selecione o gênero acima para gerar uma sugestão de nome."
                    }
                  </p>
                </div>

                {/* Step 2: Select Category */}
                <div className="space-y-3">
                  <Label>Categoria do Influenciador *</Label>
                  <Select 
                    value={state.persona.niche} 
                    onValueChange={(value) => updatePersona({ niche: value as NicheType })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Selecione uma categoria" />
                    </SelectTrigger>
                    <SelectContent>
                      {niches.map((n) => (
                        <SelectItem key={n.key} value={n.key}>{n.labelPtBR}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Não encontrou a categoria ideal? Descreva-a no campo abaixo e Nossa IA identificará automaticamente.
                  </p>
                </div>

                {/* Instagram question - before description */}
                <div className="space-y-3 p-4 bg-muted/30 rounded-lg border border-border/50">
                  <Label className="text-sm font-medium">Este influenciador já tem um Instagram?</Label>
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant={state.hasInstagram === true ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        updateState({ hasInstagram: true });
                        // Clear handle when switching to "already has"
                        updatePersona({ handle: "" });
                      }}
                    >
                      Sim, já tem
                    </Button>
                    <Button
                      type="button"
                      variant={state.hasInstagram === false ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        updateState({ hasInstagram: false });
                        // Generate a suggested handle
                        if (state.persona.name) {
                          const suggestedHandle = state.persona.name
                            .toLowerCase()
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/\s+/g, ".")
                            .replace(/[^a-z0-9.]/g, "");
                          updatePersona({ handle: suggestedHandle });
                        }
                      }}
                    >
                      Não, sugira um @
                    </Button>
                  </div>
                  
                  {state.hasInstagram === true && (
                    <div className="mt-3">
                      <Label className="text-xs text-muted-foreground">Qual é o @ do Instagram?</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                        <Input 
                          className="pl-7"
                          placeholder=""
                          value={state.persona.handle}
                          onChange={(e) => {
                            const value = e.target.value.replace(/^@+/, "");
                            updatePersona({ handle: value });
                          }}
                        />
                      </div>
                    </div>
                  )}
                  
                  {state.hasInstagram === false && (
                    <div className="mt-3">
                      <Label className="text-xs text-muted-foreground">@ do Instagram sugerido</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                        <Input 
                          className="pl-7"
                          placeholder="sugestao.de.handle"
                          value={state.persona.handle}
                          onChange={(e) => {
                            const value = e.target.value.replace(/^@+/, "");
                            updatePersona({ handle: value });
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 3: Persona Fields - Always visible */}
                <Card className="border-border/50">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">Descreva seu Influenciador Virtual ou Gêmeo Digital</CardTitle>
                      <Button 
                        onClick={handleGeneratePersona}
                        disabled={state.isGenerating || !state.persona.gender || !state.persona.name || !state.persona.niche || state.hasInstagram === null || (state.hasInstagram && !state.persona.handle)}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground"
                        size="sm"
                      >
                        {state.isGenerating ? (
                          <>
                            <Sparkles className="h-4 w-4 mr-2 animate-spin" />
                            Gerando...
                          </>
                        ) : (
                          <>
                            <Wand2 className="h-4 w-4 mr-2" />
                            Gerar tudo com IA
                          </>
                        )}
                      </Button>
                    </div>
                    <CardDescription>
                      Preencha manualmente ou clique em "Gerar tudo com IA" para criar automaticamente
                    </CardDescription>
                  </CardHeader>
                  <CardContent 
                    className="space-y-4 max-h-[450px] overflow-y-auto"
                    ref={(el) => {
                      // Check if content doesn't need scrolling (short content)
                      if (el && !state.hasScrolledPersona) {
                        const hasNoScroll = el.scrollHeight <= el.clientHeight;
                        if (hasNoScroll) {
                          updateState({ hasScrolledPersona: true });
                        }
                      }
                    }}
                    onScroll={(e) => {
                      const target = e.target as HTMLDivElement;
                      const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 20;
                      if (isAtBottom && !state.hasScrolledPersona) {
                        updateState({ hasScrolledPersona: true });
                      }
                    }}
                  >
                    {/* Description */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Descrição</Label>
                      <Textarea 
                        value={state.persona.description || state.userDescription}
                        onChange={(e) => {
                          updatePersona({ description: e.target.value });
                          updateState({ userDescription: e.target.value });
                        }}
                        placeholder="Ex: Uma jovem nutricionista de 28 anos, apaixonada por receitas saudáveis e fitness. Ela é alegre, motivadora e adora compartilhar dicas práticas..."
                        rows={4}
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Detalhes sobre personalidade, estilo, público-alvo e diferenciais.
                      </p>
                    </div>

                    {/* Tone */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Tom de Voz</Label>
                      <Textarea 
                        value={state.persona.tone}
                        onChange={(e) => updatePersona({ tone: e.target.value })}
                        placeholder="Ex: Amigável e acolhedor, usa linguagem casual com toques de humor..."
                        rows={2}
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Como o influenciador se comunica com sua audiência.
                      </p>
                    </div>

                    {/* Main Topics */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Principais Temas</Label>
                      <Textarea 
                        value={state.persona.mainTopics}
                        onChange={(e) => updatePersona({ mainTopics: e.target.value })}
                        placeholder="Ex: Receitas práticas, dicas de organização, bem-estar, produtividade..."
                        rows={2}
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Tópicos e assuntos que o influenciador aborda no conteúdo.
                      </p>
                    </div>

                    {/* Don't List */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium flex items-center gap-1">
                        <AlertCircle className="h-3 w-3 text-amber-500" />
                        O que NÃO deve fazer, falar ou postar
                      </Label>
                      <Textarea 
                        value={state.persona.dontList}
                        onChange={(e) => updatePersona({ dontList: e.target.value })}
                        placeholder="Ex: Não falar sobre política, não fazer promessas de resultados rápidos, não usar linguagem agressiva..."
                        rows={2}
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Limites e restrições de conteúdo para proteção da marca.
                      </p>
                    </div>

                    {/* Content Limits */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Limites de Conteúdo (opcional)</Label>
                      <Textarea 
                        value={state.persona.contentLimits}
                        onChange={(e) => updatePersona({ contentLimits: e.target.value })}
                        placeholder="Ex: Máximo 3 posts por semana, evitar horário comercial..."
                        rows={2}
                        className="resize-none"
                      />
                    </div>
                      
                    {/* Scroll indicator */}
                    {!state.hasScrolledPersona && (
                      <p className="text-xs text-center text-primary animate-pulse pt-2">
                        ↓ Role para baixo para continuar ↓
                      </p>
                    )}
                  </CardContent>
                </Card>
          </div>
        );

      case 2:
        // ANCHOR PHOTO STEP
        return (
          <div className="space-y-6 max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground">Foto Âncora</h2>
              <p className="text-muted-foreground mt-2">
                Esta será a foto âncora do seu Influenciador Virtual ou Gêmeo Digital. Ela será usada como referência visual permanente para geração de conteúdos.
              </p>
            </div>

            {/* Mode Selection */}
            {!state.anchorPhotoUrl && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <Card 
                  className={`cursor-pointer transition-all hover:border-primary ${state.anchorPhotoMode === "upload" ? "border-primary ring-2 ring-primary/20" : "border-border"}`}
                  onClick={() => updateState({ anchorPhotoMode: "upload" })}
                >
                  <CardContent className="p-5 text-center">
                    <div className="w-12 h-12 mx-auto rounded-full bg-blue-500/10 flex items-center justify-center mb-3">
                      <Upload className="h-6 w-6 text-blue-500" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">Enviar minha foto</h3>
                    <p className="text-xs text-muted-foreground">
                      Use uma foto real como base da identidade visual
                    </p>
                    {state.anchorPhotoMode === "upload" && (
                      <Badge className="mt-3 bg-blue-500">Selecionado</Badge>
                    )}
                  </CardContent>
                </Card>

                <Card 
                  className={`cursor-pointer transition-all hover:border-primary ${state.anchorPhotoMode === "generate" ? "border-primary ring-2 ring-primary/20" : "border-border"}`}
                  onClick={() => updateState({ anchorPhotoMode: "generate" })}
                >
                  <CardContent className="p-5 text-center">
                    <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-3">
                      <Wand2 className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">Gerar com Nossa IA</h3>
                    <p className="text-xs text-muted-foreground">
                      Nossa IA criará uma foto baseada na persona definida
                    </p>
                    {state.anchorPhotoMode === "generate" && (
                      <Badge className="mt-3 bg-primary">Selecionado</Badge>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Upload mode */}
            {state.anchorPhotoMode === "upload" && (
              <Card className="border-dashed border-2 border-border hover:border-primary transition-colors">
                <CardContent className="p-8">
                  {state.anchorPhotoUrl ? (
                    <div className="text-center space-y-4">
                      <div className="relative max-w-64 mx-auto rounded-lg overflow-hidden ring-2 ring-primary/20 bg-muted">
                        <img 
                          src={state.anchorPhotoUrl} 
                          alt="Anchor photo" 
                          className="w-full h-auto object-contain"
                        />
                      </div>
                      {state.anchorPhotoFile ? (
                        <div className="flex items-center justify-center gap-2 text-green-500">
                          <CheckCircle2 className="h-5 w-5" />
                          <span className="font-medium">Foto pronta para upload</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2 text-yellow-500">
                          <AlertCircle className="h-5 w-5" />
                          <span className="font-medium text-sm">Arquivo perdido - reenvie a foto</span>
                        </div>
                      )}
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => updateState({ anchorPhotoUrl: null, anchorPhotoFile: null, anchorPhotoMode: null })}
                      >
                        {state.anchorPhotoFile ? "Alterar foto" : "Reenviar foto"}
                      </Button>
                    </div>
                  ) : (
                    <label className="cursor-pointer block">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                      <div className="text-center space-y-4">
                        <div className="w-24 h-24 mx-auto rounded-full bg-muted flex items-center justify-center">
                          <Upload className="h-10 w-10 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">Clique para fazer upload</p>
                          <p className="text-sm text-muted-foreground">PNG, JPG ou WEBP até 10MB</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            A foto será usada diretamente como referência visual
                          </p>
                        </div>
                      </div>
                    </label>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Generate with AI option */}
            {state.anchorPhotoMode === "generate" && (
              <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
                <CardContent className="p-8">
                  {state.anchorPhotoUrl ? (
                    <div className="text-center space-y-4">
                      <div className="relative w-48 h-48 mx-auto rounded-full overflow-hidden ring-4 ring-primary/20 bg-muted">
                        <img 
                          src={state.anchorPhotoUrl} 
                          alt="Generated photo" 
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex items-center justify-center gap-2 text-green-500">
                        <CheckCircle2 className="h-5 w-5" />
                        <span className="font-medium">Foto gerada com sucesso</span>
                      </div>
                      <div className="flex gap-2 justify-center">
                        <Button 
                          variant="outline"
                          size="sm"
                          onClick={handleGenerateAnchorPhoto}
                          disabled={state.isGeneratingPhoto}
                          className="border-primary/50 text-primary hover:bg-primary/10 hover:text-primary"
                        >
                          <Wand2 className="h-4 w-4 mr-2" />
                          Gerar outra
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => updateState({ anchorPhotoUrl: null, anchorPhotoFile: null, anchorPhotoMode: null })}
                        >
                          Alterar modo
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center space-y-4">
                      <div className="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                        <Sparkles className="h-10 w-10 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">Gerar foto com Nossa IA</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Baseado na persona: <span className="text-primary">{state.persona.name}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Categoria: {niches.find(n => n.key === state.persona.niche)?.labelPtBR || state.persona.niche}
                        </p>
                      </div>
                      <Button 
                        onClick={handleGenerateAnchorPhoto}
                        disabled={state.isGeneratingPhoto}
                        size="lg"
                        className="mt-2 bg-primary hover:bg-primary/90 text-primary-foreground"
                      >
                        {state.isGeneratingPhoto ? (
                          <>
                            <Sparkles className="h-4 w-4 mr-2 animate-spin" />
                            Gerando foto...
                          </>
                        ) : (
                          <>
                            <Wand2 className="h-4 w-4 mr-2" />
                            Gerar Foto com Nossa IA
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-500">Importante</p>
                  <p className="text-muted-foreground mt-1">
                    Esta imagem será a referência facial permanente. {state.anchorPhotoMode === "upload" ? "Use uma foto com boa iluminação e o rosto claramente visível." : "A IA gerará uma foto adequada ao nicho e persona definidos."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 3:
        // Voice step
        return (
          <VoiceSelectionStep
            influencerName={state.persona.name}
            onVoiceConfigured={(config) => updateState({ voiceConfig: config })}
            initialConfig={state.voiceConfig}
          />
        );

      case 4:
        return (
          <div className="space-y-6 max-w-6xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground">Escolha a frequência de conteúdo</h2>
              <p className="text-muted-foreground mt-2 max-w-3xl mx-auto">
                Seu influenciador precisa postar continuamente, mesmo sem campanhas. Dessa forma seu perfil cresce e gera engajamento. Mais engajamento, mais campanhas. A mensalidade mantém ele ativo e recebendo conteúdo para postar com a frequência que você escolher.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {SUBSCRIPTION_TIERS.map((tier) => (
                <Card 
                  key={tier.id}
                  className={`cursor-pointer transition-all hover:border-primary relative ${state.subscriptionPlan === tier.id ? "border-primary ring-2 ring-primary/20" : "border-border"} ${tier.popular ? "ring-2 ring-amber-500/50" : ""}`}
                  onClick={() => updateState({ subscriptionPlan: tier.id })}
                >
                  {tier.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-amber-500 text-white shadow-lg">Mais popular</Badge>
                    </div>
                  )}
                  <CardContent className="p-5 pt-8">
                    {/* Foto/Imagem Option */}
                    <div className="text-center mb-4">
                      <h3 className="text-lg font-bold text-foreground">{tier.name} {tier.foto.label}</h3>
                      <div className="space-y-1 my-3">
                        <p className={`text-sm font-medium ${tier.color}`}>
                          {tier.foto.weeklyPosts} posts + {tier.foto.weeklyStories} Stories/semana
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {tier.foto.monthlyPosts} posts + {tier.foto.monthlyStories} Stories/mês
                        </p>
                      </div>
                      <div>
                        <span className="text-2xl font-bold text-foreground">{tier.foto.price}</span>
                        <span className="text-muted-foreground text-sm">/mês</span>
                      </div>
                    </div>

                    {/* Video/Reels Option */}
                    <div className="text-center mb-4 mt-4 pt-4 border-t border-border">
                      <h3 className="text-lg font-bold text-foreground">{tier.name} {tier.video.label}</h3>
                      <p className={`text-sm font-medium my-2 ${tier.color}`}>
                        {tier.video.monthlyVideos} Videos/mês*
                      </p>
                      <div>
                        <span className="text-2xl font-bold text-foreground">{tier.video.price}</span>
                        <span className="text-muted-foreground text-sm">/mês</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-3 my-4">
                      <div className="h-px bg-border flex-1" />
                      <span className="text-xs text-muted-foreground font-medium">OU</span>
                      <div className="h-px bg-border flex-1" />
                    </div>

                    {/* Pacote Completo Option */}
                    <div className="text-center mb-4 bg-primary/5 rounded-lg p-3">
                      <h3 className="text-lg font-bold text-foreground">{tier.pacote.label}</h3>
                      <p className="text-xs text-muted-foreground my-1">{tier.pacote.sublabel}</p>
                      <div>
                        <span className="text-2xl font-bold text-primary">{tier.pacote.price}</span>
                      </div>
                    </div>
                    
                    {/* Features */}
                    <div className="space-y-2 text-left border-t border-border pt-4 mt-4">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                        <span>Conteúdo gerado pela Nossa IA</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                        <span>Área administrativa</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                        <span>Elegível para campanhas pagas</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                        <span>Você fica com {tier.campaignShare}% das campanhas</span>
                      </div>
                    </div>
                    
                    {state.subscriptionPlan === tier.id && (
                      <div className="mt-4 pt-3 border-t border-border text-center">
                        <Badge className="bg-primary text-primary-foreground">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Selecionado
                        </Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Video Disclaimer */}
            <p className="text-xs text-muted-foreground text-center max-w-2xl mx-auto">
              *Videos "cinema" de até 8s e/ou vídeos "talking head" de até 30s. Fale com nossa equipe para maiores detalhes ou projetos especiais.
            </p>
          </div>
        );

      case 5:
        const selectedTier = SUBSCRIPTION_TIERS.find(p => p.id === state.subscriptionPlan);
        const nicheData = niches.find(n => n.key === state.persona.niche);
        
        return (
          <div className="space-y-6 max-w-4xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-foreground">Pré-visualização</h2>
              <p className="text-muted-foreground mt-2">Revise os dados e veja como seu Influenciador pode aparecer</p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Left Column - Info Card */}
              <Card className="overflow-hidden">
                <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6">
                  <div className="flex items-center gap-4">
                    {state.anchorPhotoUrl ? (
                      <img 
                        src={state.anchorPhotoUrl} 
                        alt={state.persona.name}
                        className="w-20 h-20 rounded-full object-contain bg-muted ring-4 ring-background"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
                        <User className="h-10 w-10 text-muted-foreground" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-xl font-bold text-foreground">{state.persona.name}</h3>
                      <p className="text-muted-foreground">@{state.persona.handle || normalizeHandle(state.persona.name)}</p>
                      {nicheData && (
                        <Badge className="mt-2">{nicheData.labelPtBR}</Badge>
                      )}
                    </div>
                  </div>
                </div>

                <CardContent className="p-6 space-y-4">
                  {state.persona.description && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Descrição</Label>
                      <p className="text-sm text-foreground">{state.persona.description}</p>
                    </div>
                  )}

                  {state.persona.tone && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Tom de Voz</Label>
                      <p className="text-sm text-foreground">{state.persona.tone}</p>
                    </div>
                  )}

                  {selectedTier && (
                    <div className="border-t border-border pt-4 mt-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-xs text-muted-foreground">Plano Selecionado</Label>
                          <p className="font-medium text-foreground">{selectedTier.name}</p>
                        </div>
                        <div className="text-right">
                          <Label className="text-xs text-muted-foreground">Frequência</Label>
                          <p className={`font-medium ${selectedTier.color}`}>{selectedTier.foto.weeklyPosts} posts + {selectedTier.foto.weeklyStories} Stories/sem</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mt-4">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-medium text-amber-500">Em aprovação pelo InfluencerOS</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Right Column - Visual Preview with Real AI Content */}
              <InfluencerPreviewBlock
                anchorPhotoUrl={state.anchorPhotoUrl}
                influencerName={state.persona.name}
                handle={state.persona.handle || normalizeHandle(state.persona.name)}
                niche={state.persona.niche || "default"}
                description={state.persona.description}
                tone={state.persona.tone}
                identityImages={state.identityImages}
                isGeneratingIdentity={state.isGeneratingIdentity}
              />
            </div>

            <Button 
              size="lg" 
              className="w-full"
              onClick={handleCreateInfluencer}
              disabled={state.isCreating}
            >
              {state.isCreating ? (
                <>
                  <Sparkles className="h-4 w-4 mr-2 animate-spin" />
                  Criando influenciador...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Confirmar e Criar Influenciador
                </>
              )}
            </Button>
          </div>
        );

      case 6:
        return (
          <div className="space-y-6 max-w-2xl mx-auto text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", duration: 0.6 }}
              className="w-24 h-24 mx-auto rounded-full bg-green-500/10 flex items-center justify-center"
            >
              <CheckCircle2 className="h-12 w-12 text-green-500" />
            </motion.div>

            <h2 className="text-2xl font-bold text-foreground">Influenciador Virtual Criado!</h2>
            <p className="text-muted-foreground">
              Seu Influenciador Virtual foi criado com sucesso e está aguardando aprovação do InfluencerOS.
            </p>

            <Card className="bg-muted/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-4 justify-center">
                  {state.anchorPhotoUrl && (
                    <img 
                      src={state.anchorPhotoUrl} 
                      alt={state.persona.name}
                      className="w-16 h-16 rounded-full object-cover"
                    />
                  )}
                  <div className="text-left">
                    <p className="font-semibold text-foreground">{state.persona.name}</p>
                    <p className="text-sm text-muted-foreground">@{state.persona.handle}</p>
                    <Badge variant="secondary" className="mt-1 bg-amber-500/10 text-amber-600 border-amber-500/30">
                      <Clock className="h-3 w-3 mr-1" />
                      Pendente de aprovação
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
              <h3 className="font-medium text-blue-500 mb-2">O que acontece agora?</h3>
              <ul className="text-sm text-muted-foreground space-y-2 text-left">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  Sua solicitação será analisada pela equipe do InfluencerOS
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  Após aprovação, o influenciador será ativado automaticamente
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  Conteúdos começarão a ser gerados conforme o plano selecionado
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  Acompanhe o status em "Meus Influenciadores" no seu Portal
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
              <Button onClick={() => navigate("/account")} className="gap-2">
                <User className="h-4 w-4" />
                Ver Meus Influenciadores
              </Button>
              <Button variant="outline" onClick={() => navigate("/account")}>
                Voltar para Minha Conta
              </Button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <Helmet>
        <title>Criar Influenciador Virtual | InfluencerOS</title>
        <meta name="description" content="Crie seu próprio Influenciador Virtual ou Gêmeo Digital com vida própria" />
      </Helmet>

      <main className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Button 
                variant="ghost" 
                onClick={() => state.step === 1 ? navigate("/account") : prevStep()}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {state.step === 1 ? "Voltar" : "Passo Anterior"}
              </Button>

              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                <span className="font-semibold text-foreground">Criar Influenciador Virtual</span>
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
          </div>
        </header>

        {/* Progress Steps */}
        {state.step < 7 && (
          <div className="border-b border-border bg-card/50">
            <div className="max-w-6xl mx-auto px-4 py-4">
              <div className="flex items-center justify-center gap-2 overflow-x-auto">
                {STEPS.slice(0, 6).map((s, i) => (
                  <div key={s.id} className="flex items-center">
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm transition-colors ${
                      state.step === s.id 
                        ? "bg-primary text-primary-foreground" 
                        : state.step > s.id 
                          ? "bg-primary/20 text-primary" 
                          : "bg-muted text-muted-foreground"
                    }`}>
                      <span className="font-medium">{s.id}</span>
                      <span className="hidden sm:inline">{s.title}</span>
                    </div>
                    {i < 5 && (
                      <div className={`w-8 h-0.5 mx-1 ${state.step > s.id ? "bg-primary" : "bg-border"}`} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="max-w-6xl mx-auto px-4 py-8 pb-32 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={state.step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderStep()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Navigation */}
        {state.step < 6 && (
          <footer className="fixed bottom-0 left-0 right-0 border-t border-border bg-card p-4">
            <div className="max-w-6xl mx-auto flex justify-between">
              <Button 
                variant="outline" 
                onClick={prevStep}
                disabled={state.step === 1}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Passo Anterior
              </Button>

              <Button 
                onClick={nextStep}
                disabled={!canProceed()}
              >
                Próximo Passo
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </footer>
        )}
      </main>
    </>
  );
}
