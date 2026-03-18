import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Check, Sparkles, User, Palette, Lock, BookOpen, Layers, Eye, Upload, ImageIcon, Loader2, Wand2, X, Save } from "lucide-react";
import { useCreateCharacter, useUploadCharacterAsset, useUpdateCharacterProfile } from "@/hooks/useCharacterProfiles";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const DRAFT_STORAGE_KEY = "character_wizard_draft";

const STEPS = [
  { id: "basics", label: "Básico", icon: Sparkles },
  { id: "personality", label: "Personalidade", icon: User },
  { id: "visual", label: "Identidade Visual", icon: Palette },
  { id: "style_lock", label: "Style Lock", icon: Lock },
  { id: "story", label: "Universo", icon: BookOpen },
  { id: "content", label: "Conteúdo", icon: Layers },
  { id: "review", label: "Revisão", icon: Eye },
];

const CATEGORIES = [
  { value: "mascot", label: "Mascote" },
  { value: "alien", label: "Alienígena" },
  { value: "cartoon", label: "Cartoon" },
  { value: "educational", label: "Educacional" },
  { value: "kids", label: "Infantil" },
  { value: "fantasy", label: "Fantasia" },
  { value: "animal", label: "Animal" },
  { value: "sci-fi", label: "Sci-Fi" },
  { value: "brand_character", label: "Personagem de Marca" },
  { value: "custom", label: "Personalizado" },
];

const RENDERING_MODES = [
  "2D flat cartoon",
  "2D premium cartoon",
  "comic book",
  "cel shaded",
  "animated character in real world",
  "cartoon cinematic",
  "storybook illustration",
];

const CONTENT_MODES = [
  { key: "single_post", label: "Post Único" },
  { key: "storytelling_carousel", label: "Carrossel Narrativo" },
  { key: "comic_strip", label: "Tirinha / HQ" },
  { key: "static_episode", label: "Episódio Estático" },
  { key: "character_with_humans", label: "Personagem + Humanos" },
  { key: "character_with_cartoons", label: "Personagem + Outros Cartoons" },
  { key: "educational_scene", label: "Cena Educacional" },
  { key: "brand_campaign", label: "Campanha de Marca" },
  { key: "humor_scene", label: "Cena de Humor" },
  { key: "narrative_series", label: "Série Narrativa" },
];

const CONTINUITY_PRESETS = [
  { value: "ultra_consistent", label: "Ultra Consistente", desc: "Máxima preservação - ideal para mascotes" },
  { value: "balanced", label: "Balanceado", desc: "Boa consistência com alguma variação" },
  { value: "expressive", label: "Expressivo", desc: "Mais variações permitidas" },
  { value: "experimental", label: "Experimental", desc: "Liberdade criativa total" },
];

export default function CreateCharacterWizard() {
  const navigate = useNavigate();
  const createCharacter = useCreateCharacter();
  const updateProfile = useUpdateCharacterProfile();
  const uploadAsset = useUploadCharacterAsset();
  const [step, setStep] = useState(0);
  const [anchorFile, setAnchorFile] = useState<File | null>(null);
  const [anchorPreview, setAnchorPreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Draft tracking - once created in DB, we have IDs
  const [draftProfileId, setDraftProfileId] = useState<string | null>(null);
  const [draftInfluencerId, setDraftInfluencerId] = useState<string | null>(null);
  const [lastSavedStep, setLastSavedStep] = useState(-1);

  // Form state
  const [basics, setBasics] = useState({
    character_name: "",
    internal_name: "",
    category: "cartoon",
    short_description: "",
    public_bio: "",
    universe_name: "",
    backstory: "",
    language: "pt-BR",
    audience: "",
  });

  const [personality, setPersonality] = useState({
    archetype: "",
    tone_of_voice: "",
    humor_style: "",
    emotional_range: "",
    core_values: "",
    recurring_behaviors: "",
    catchphrases: "",
    likes: "",
    dislikes: "",
    goals: "",
    fears: "",
    human_relationship_style: "",
    character_relationship_style: "",
  });

  const [visual, setVisual] = useState({
    primary_colors: "",
    secondary_colors: "",
    clothing_description: "",
    body_shape: "",
    head_shape: "",
    eye_shape: "",
    accessories: "",
    special_traits: "",
    species_type: "",
    style_type: "",
    outline_type: "",
    texture_type: "",
    proportion_notes: "",
  });

  const [styleLock, setStyleLock] = useState({
    style_lock: true,
    palette_lock: true,
    proportion_lock: true,
    clothing_lock: true,
    accessory_lock: true,
    expression_bias: "neutral",
    rendering_mode: "2D premium cartoon",
  });

  const [storyUniverse, setStoryUniverse] = useState({
    world_description: "",
    recurring_locations: "",
    recurring_supporting_characters: "",
    rivals: "",
    friends: "",
    narrative_themes: "",
    episode_style: "",
    canon_rules: "",
    never_does: "",
    always_does: "",
  });

  const [contentModes, setContentModes] = useState<string[]>(["single_post", "comic_strip"]);
  const [continuityPreset, setContinuityPreset] = useState("ultra_consistent");

  // Restore draft from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft.basics) setBasics(draft.basics);
        if (draft.personality) setPersonality(draft.personality);
        if (draft.visual) setVisual(draft.visual);
        if (draft.styleLock) setStyleLock(draft.styleLock);
        if (draft.storyUniverse) setStoryUniverse(draft.storyUniverse);
        if (draft.contentModes) setContentModes(draft.contentModes);
        if (draft.continuityPreset) setContinuityPreset(draft.continuityPreset);
        if (draft.draftProfileId) setDraftProfileId(draft.draftProfileId);
        if (draft.draftInfluencerId) setDraftInfluencerId(draft.draftInfluencerId);
        if (typeof draft.step === "number") setStep(draft.step);
        if (typeof draft.lastSavedStep === "number") setLastSavedStep(draft.lastSavedStep);
        toast.info("Rascunho restaurado! Continue de onde parou.");
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  // Save to localStorage on any state change
  const saveDraftToLocal = useCallback(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({
        basics, personality, visual, styleLock, storyUniverse,
        contentModes, continuityPreset,
        draftProfileId, draftInfluencerId,
        step, lastSavedStep,
      }));
    } catch {
      // ignore storage errors
    }
  }, [basics, personality, visual, styleLock, storyUniverse, contentModes, continuityPreset, draftProfileId, draftInfluencerId, step, lastSavedStep]);

  useEffect(() => {
    saveDraftToLocal();
  }, [saveDraftToLocal]);

  // Save current step data to database
  const saveStepToDB = async (currentStep: number) => {
    setIsSaving(true);
    try {
      if (!draftProfileId) {
        // First save: create the draft in DB
        const result = await createCharacter.mutateAsync({
          character_name: basics.character_name,
          internal_name: basics.internal_name,
          category: basics.category,
          short_description: basics.short_description,
          public_bio: basics.public_bio,
          universe_name: basics.universe_name,
          backstory: basics.backstory,
          language: basics.language,
          audience: basics.audience,
          personality_json: personality,
          visual_identity_json: visual,
          style_lock_json: styleLock,
          story_universe_json: storyUniverse,
          content_modes_json: contentModes,
          continuity_preset: continuityPreset,
        });

        if (result?.profile?.id) {
          setDraftProfileId(result.profile.id);
          setDraftInfluencerId(result.influencer.id);
          setLastSavedStep(currentStep);

          // Upload anchor if available
          if (anchorFile) {
            try {
              await uploadAsset.mutateAsync({
                characterProfileId: result.profile.id,
                file: anchorFile,
                assetType: "front_full_body",
                sortOrder: 0,
              });
            } catch {
              // non-blocking
            }
          }
        }
      } else {
        // Update existing draft
        // Update influencer name/handle if changed
        await supabase
          .from("influencers")
          .update({
            name: basics.character_name,
            handle: `@${(basics.internal_name || basics.character_name).toLowerCase().replace(/\s+/g, '_')}`,
          })
          .eq("id", draftInfluencerId!);

        // Update character profile
        await updateProfile.mutateAsync({
          id: draftProfileId,
          character_name: basics.character_name,
          internal_name: basics.internal_name,
          category: basics.category,
          short_description: basics.short_description,
          public_bio: basics.public_bio,
          universe_name: basics.universe_name,
          backstory: basics.backstory,
          language: basics.language,
          audience: basics.audience,
          personality_json: personality,
          visual_identity_json: visual,
          style_lock_json: styleLock,
          story_universe_json: storyUniverse,
          content_modes_json: contentModes,
          continuity_preset: continuityPreset,
        });

        // Upload anchor if available and not yet uploaded
        if (anchorFile && currentStep === 2) {
          try {
            await uploadAsset.mutateAsync({
              characterProfileId: draftProfileId,
              file: anchorFile,
              assetType: "front_full_body",
              sortOrder: 0,
            });
          } catch {
            // non-blocking
          }
        }

        setLastSavedStep(currentStep);
      }

      toast.success("Etapa salva!", { duration: 2000 });
    } catch (err) {
      console.error("Error saving step:", err);
      toast.error("Erro ao salvar etapa. Os dados estão salvos localmente.");
    } finally {
      setIsSaving(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return basics.character_name.trim().length > 0;
    return true;
  };

  const handleAnchorUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnchorFile(file);
    const url = URL.createObjectURL(file);
    setAnchorPreview(url);
  };

  const removeAnchor = () => {
    setAnchorFile(null);
    setAnchorPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const analyzeAnchorWithAI = async () => {
    if (!anchorFile) return;
    setIsAnalyzing(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(",")[1]);
        };
        reader.readAsDataURL(anchorFile);
      });

      const { data, error } = await supabase.functions.invoke("analyze-character-anchor", {
        body: { image_base64: base64 },
      });

      if (error) throw error;
      if (data?.visual_identity) {
        const vi = data.visual_identity;
        setVisual((prev) => ({
          ...prev,
          primary_colors: vi.primary_colors || prev.primary_colors,
          secondary_colors: vi.secondary_colors || prev.secondary_colors,
          species_type: vi.species_type || prev.species_type,
          body_shape: vi.body_shape || prev.body_shape,
          head_shape: vi.head_shape || prev.head_shape,
          eye_shape: vi.eye_shape || prev.eye_shape,
          style_type: vi.style_type || prev.style_type,
          outline_type: vi.outline_type || prev.outline_type,
          texture_type: vi.texture_type || prev.texture_type,
          clothing_description: vi.clothing_description || prev.clothing_description,
          accessories: vi.accessories || prev.accessories,
          special_traits: vi.special_traits || prev.special_traits,
          proportion_notes: vi.proportion_notes || prev.proportion_notes,
        }));
        if (vi.rendering_mode_suggestion) {
          const matchedMode = RENDERING_MODES.find(
            (m) => m.toLowerCase() === vi.rendering_mode_suggestion?.toLowerCase()
          );
          if (matchedMode) {
            setStyleLock((prev) => ({ ...prev, rendering_mode: matchedMode }));
          }
        }
        toast.success("Identidade visual preenchida a partir da imagem!");
      }
    } catch (err) {
      console.error("Error analyzing anchor:", err);
      toast.error("Erro ao analisar imagem com IA");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleNextStep = async () => {
    // Save current step to DB before advancing
    await saveStepToDB(step);
    setStep((s) => s + 1);
  };

  const handleFinalize = async () => {
    // Final save - just update status to active
    await saveStepToDB(step);

    // Update influencer status to Active if needed
    if (draftInfluencerId) {
      await supabase
        .from("influencers")
        .update({ status: "Active" })
        .eq("id", draftInfluencerId);

      // Auto-create persona from Character Studio data
      const visualGuidelines = [
        visual.style_type && `Estilo: ${visual.style_type}`,
        visual.primary_colors && `Cores primárias: ${visual.primary_colors}`,
        visual.secondary_colors && `Cores secundárias: ${visual.secondary_colors}`,
        visual.clothing_description && `Vestimenta: ${visual.clothing_description}`,
        visual.accessories && `Acessórios: ${visual.accessories}`,
        visual.special_traits && `Traços especiais: ${visual.special_traits}`,
        styleLock.rendering_mode && `Modo de renderização: ${styleLock.rendering_mode}`,
      ].filter(Boolean).join(". ");

      const contentPillars = storyUniverse.narrative_themes
        ? storyUniverse.narrative_themes.split(",").map((t: string) => ({
            name: t.trim(),
            description: `Tema narrativo do personagem ${basics.character_name}`,
          }))
        : null;

      const personaData = {
        influencer_id: draftInfluencerId,
        bio: basics.public_bio || basics.short_description || `${basics.character_name} é um personagem ${basics.category} criado no Character Studio.`,
        personality: [
          personality.archetype && `Arquétipo: ${personality.archetype}`,
          personality.tone_of_voice && `Tom: ${personality.tone_of_voice}`,
          personality.humor_style && `Humor: ${personality.humor_style}`,
          personality.core_values && `Valores: ${personality.core_values}`,
        ].filter(Boolean).join(". ") || "Personagem autêntico e cativante",
        voice_style: personality.tone_of_voice || "Estilo único do personagem",
        visual_guidelines: visualGuidelines || "Seguir identidade visual do Character Studio",
        content_pillars: contentPillars as any,
        do_list: storyUniverse.always_does || null,
        dont_list: storyUniverse.never_does || null,
        forbidden_topics: storyUniverse.never_does || "Evitar conteúdo fora do universo do personagem",
        language: basics.language || "pt-BR",
      };

      // Upsert persona (in case one already exists)
      const { error: personaError } = await supabase
        .from("personas")
        .upsert(personaData, { onConflict: "influencer_id" });

      if (personaError) {
        console.error("Error creating persona:", personaError);
        toast.error("Personagem ativado, mas houve erro ao criar a persona. Você pode criá-la manualmente.");
      }
    }

    // Clear local draft
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    toast.success("Personagem finalizado com sucesso!");
    navigate("/character-studio");
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    toast.info("Rascunho descartado");
    navigate("/character-studio");
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-4xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate("/character-studio")}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <h1 className="text-xl font-bold text-foreground">Criar Personagem</h1>
                <p className="text-sm text-muted-foreground">
                  Etapa {step + 1} de {STEPS.length} — {STEPS[step].label}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {draftProfileId && (
                  <Badge variant="outline" className="text-[10px] gap-1">
                    <Save className="h-3 w-3" />
                    Rascunho salvo
                  </Badge>
                )}
                {isSaving && (
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Salvando...
                  </Badge>
                )}
              </div>
            </div>

            <Progress value={progress} className="h-1.5" />

            {/* Step indicators */}
            <div className="flex gap-1 overflow-x-auto pb-2">
              {STEPS.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => i <= step && setStep(i)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    i === step
                      ? "bg-primary text-primary-foreground"
                      : i < step
                      ? "bg-primary/10 text-primary cursor-pointer"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <s.icon className="h-3 w-3" />
                  {s.label}
                  {i <= lastSavedStep && i < step && (
                    <Check className="h-3 w-3 ml-0.5" />
                  )}
                </button>
              ))}
            </div>

            {/* Step Content */}
            <Card>
              <CardContent className="p-6">
                {step === 0 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Informações Básicas</CardTitle>
                    </CardHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Nome do Personagem *</Label>
                        <Input value={basics.character_name} onChange={(e) => setBasics({ ...basics, character_name: e.target.value })} placeholder="Ex: Zorp, o ET" />
                      </div>
                      <div className="space-y-2">
                        <Label>Nome Interno</Label>
                        <Input value={basics.internal_name} onChange={(e) => setBasics({ ...basics, internal_name: e.target.value })} placeholder="Ex: zorp_et" />
                      </div>
                      <div className="space-y-2">
                        <Label>Categoria</Label>
                        <Select value={basics.category} onValueChange={(v) => setBasics({ ...basics, category: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CATEGORIES.map((c) => (
                              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Idioma</Label>
                        <Select value={basics.language} onValueChange={(v) => setBasics({ ...basics, language: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pt-BR">Português (BR)</SelectItem>
                            <SelectItem value="en-US">English (US)</SelectItem>
                            <SelectItem value="es">Español</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Descrição Curta</Label>
                      <Input value={basics.short_description} onChange={(e) => setBasics({ ...basics, short_description: e.target.value })} placeholder="Uma frase sobre o personagem" />
                    </div>
                    <div className="space-y-2">
                      <Label>Bio Pública</Label>
                      <Textarea value={basics.public_bio} onChange={(e) => setBasics({ ...basics, public_bio: e.target.value })} placeholder="Bio que aparecerá no perfil do personagem" rows={3} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Nome do Universo</Label>
                        <Input value={basics.universe_name} onChange={(e) => setBasics({ ...basics, universe_name: e.target.value })} placeholder="Ex: Galáxia Zorp" />
                      </div>
                      <div className="space-y-2">
                        <Label>Público-Alvo</Label>
                        <Input value={basics.audience} onChange={(e) => setBasics({ ...basics, audience: e.target.value })} placeholder="Ex: Jovens 18-35, humor" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Backstory / Origem</Label>
                      <Textarea value={basics.backstory} onChange={(e) => setBasics({ ...basics, backstory: e.target.value })} placeholder="A história de fundo do personagem" rows={3} />
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Personalidade</CardTitle>
                    </CardHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { key: "archetype", label: "Arquétipo", placeholder: "Ex: O Explorador Inocente" },
                        { key: "tone_of_voice", label: "Tom de Voz", placeholder: "Ex: Curioso e entusiasmado" },
                        { key: "humor_style", label: "Estilo de Humor", placeholder: "Ex: Inocência cômica" },
                        { key: "emotional_range", label: "Amplitude Emocional", placeholder: "Ex: Alegre a confuso" },
                        { key: "core_values", label: "Valores Centrais", placeholder: "Ex: Curiosidade, amizade" },
                        { key: "recurring_behaviors", label: "Comportamentos Recorrentes", placeholder: "Ex: Sempre cheira comida" },
                        { key: "catchphrases", label: "Bordões", placeholder: "Ex: 'Que coisa mais terrestre!'" },
                        { key: "likes", label: "Gosta de", placeholder: "Ex: Pastel, café" },
                        { key: "dislikes", label: "Não Gosta de", placeholder: "Ex: Boletos, trânsito" },
                        { key: "goals", label: "Objetivos", placeholder: "Ex: Entender os humanos" },
                        { key: "fears", label: "Medos", placeholder: "Ex: Ficar sozinho na Terra" },
                        { key: "human_relationship_style", label: "Relação com Humanos", placeholder: "Ex: Amigável e curioso" },
                      ].map((field) => (
                        <div key={field.key} className="space-y-2">
                          <Label>{field.label}</Label>
                          <Input
                            value={(personality as any)[field.key]}
                            onChange={(e) => setPersonality({ ...personality, [field.key]: e.target.value })}
                            placeholder={field.placeholder}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <Label>Relação com Outros Personagens</Label>
                      <Textarea
                        value={personality.character_relationship_style}
                        onChange={(e) => setPersonality({ ...personality, character_relationship_style: e.target.value })}
                        placeholder="Como o personagem interage com outros cartoons"
                        rows={2}
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Identidade Visual</CardTitle>
                      <p className="text-sm text-muted-foreground">Envie uma imagem de referência do personagem e a IA preencherá os campos automaticamente, ou preencha manualmente.</p>
                    </CardHeader>

                    {/* Anchor Image Upload */}
                    <div className="space-y-3">
                      <Label className="text-sm font-semibold">Imagem Âncora do Personagem</Label>
                      <div className="flex gap-4 items-start">
                        {anchorPreview ? (
                          <div className="relative group">
                            <img
                              src={anchorPreview}
                              alt="Âncora"
                              className="w-40 h-40 object-cover rounded-lg border-2 border-primary/30"
                            />
                            <button
                              onClick={removeAnchor}
                              className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="w-40 h-40 border-2 border-dashed border-muted-foreground/30 rounded-lg flex flex-col items-center justify-center gap-2 hover:border-primary/50 hover:bg-primary/5 transition-colors cursor-pointer"
                          >
                            <Upload className="h-6 w-6 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground text-center px-2">Enviar imagem de referência</span>
                          </button>
                        )}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleAnchorUpload}
                          className="hidden"
                        />
                        <div className="flex-1 space-y-2">
                          <p className="text-xs text-muted-foreground">
                            Envie uma imagem do personagem (ilustração, concept art, rascunho). A IA analisará e preencherá automaticamente os campos de identidade visual.
                          </p>
                          {anchorFile && (
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={analyzeAnchorWithAI}
                                disabled={isAnalyzing}
                                className="gap-1.5"
                              >
                                {isAnalyzing ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Analisando...
                                  </>
                                ) : (
                                  <>
                                    <Wand2 className="h-3.5 w-3.5" />
                                    Preencher com IA
                                  </>
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                                className="gap-1.5 text-muted-foreground"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                Trocar
                              </Button>
                            </div>
                          )}
                          {!anchorFile && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => fileInputRef.current?.click()}
                              className="gap-1.5 text-muted-foreground"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Escolher arquivo
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isAnalyzing && (
                      <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg flex items-center gap-2 text-sm text-primary">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        A IA está analisando a imagem e preenchendo os campos...
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { key: "primary_colors", label: "Cores Primárias", placeholder: "Ex: Verde-limão, roxo escuro" },
                        { key: "secondary_colors", label: "Cores Secundárias", placeholder: "Ex: Amarelo, branco" },
                        { key: "species_type", label: "Tipo de Espécie", placeholder: "Ex: Alienígena humanoide" },
                        { key: "body_shape", label: "Formato do Corpo", placeholder: "Ex: Baixo e rechonchudo" },
                        { key: "head_shape", label: "Formato da Cabeça", placeholder: "Ex: Grande e oval" },
                        { key: "eye_shape", label: "Formato dos Olhos", placeholder: "Ex: Grandes e brilhantes" },
                        { key: "style_type", label: "Tipo de Estilo", placeholder: "Ex: Cartoon estilizado" },
                        { key: "outline_type", label: "Tipo de Contorno", placeholder: "Ex: Traço grosso suave" },
                        { key: "texture_type", label: "Tipo de Textura", placeholder: "Ex: Flat com sombras suaves" },
                      ].map((field) => (
                        <div key={field.key} className="space-y-2">
                          <Label>{field.label}</Label>
                          <Input
                            value={(visual as any)[field.key]}
                            onChange={(e) => setVisual({ ...visual, [field.key]: e.target.value })}
                            placeholder={field.placeholder}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <Label>Descrição da Roupa</Label>
                      <Textarea value={visual.clothing_description} onChange={(e) => setVisual({ ...visual, clothing_description: e.target.value })} placeholder="Ex: Camiseta azul com estrela, bermuda preta" rows={2} />
                    </div>
                    <div className="space-y-2">
                      <Label>Acessórios</Label>
                      <Input value={visual.accessories} onChange={(e) => setVisual({ ...visual, accessories: e.target.value })} placeholder="Ex: Boné, mochila espacial" />
                    </div>
                    <div className="space-y-2">
                      <Label>Traços Especiais</Label>
                      <Input value={visual.special_traits} onChange={(e) => setVisual({ ...visual, special_traits: e.target.value })} placeholder="Ex: Antenas luminosas, manchas brilhantes" />
                    </div>
                    <div className="space-y-2">
                      <Label>Notas de Proporção</Label>
                      <Textarea value={visual.proportion_notes} onChange={(e) => setVisual({ ...visual, proportion_notes: e.target.value })} placeholder="Ex: Cabeça ~40% do corpo, braços curtos" rows={2} />
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Style Lock</CardTitle>
                      <p className="text-sm text-muted-foreground">Defina travas de consistência visual persistente</p>
                    </CardHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[
                        { key: "style_lock", label: "Travar Estilo de Desenho" },
                        { key: "palette_lock", label: "Travar Paleta de Cores" },
                        { key: "proportion_lock", label: "Travar Proporções" },
                        { key: "clothing_lock", label: "Travar Roupa Padrão" },
                        { key: "accessory_lock", label: "Travar Acessórios" },
                      ].map((lock) => (
                        <div key={lock.key} className="flex items-center gap-3 p-3 rounded-lg border border-border/50">
                          <Checkbox
                            checked={(styleLock as any)[lock.key]}
                            onCheckedChange={(checked) => setStyleLock({ ...styleLock, [lock.key]: checked })}
                          />
                          <Label className="cursor-pointer">{lock.label}</Label>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <Label>Expressão Padrão</Label>
                      <Select value={styleLock.expression_bias} onValueChange={(v) => setStyleLock({ ...styleLock, expression_bias: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["neutral", "happy", "curious", "excited", "mischievous", "confident", "shy"].map((e) => (
                            <SelectItem key={e} value={e}>{e.charAt(0).toUpperCase() + e.slice(1)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Modo de Renderização</Label>
                      <Select value={styleLock.rendering_mode} onValueChange={(v) => setStyleLock({ ...styleLock, rendering_mode: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {RENDERING_MODES.map((m) => (
                            <SelectItem key={m} value={m}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Preset de Continuidade</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {CONTINUITY_PRESETS.map((p) => (
                          <button
                            key={p.value}
                            onClick={() => setContinuityPreset(p.value)}
                            className={`p-3 rounded-lg border text-left transition-colors ${
                              continuityPreset === p.value
                                ? "border-primary bg-primary/5"
                                : "border-border/50 hover:border-border"
                            }`}
                          >
                            <p className="font-medium text-sm">{p.label}</p>
                            <p className="text-xs text-muted-foreground">{p.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Universo Narrativo</CardTitle>
                    </CardHeader>
                    {[
                      { key: "world_description", label: "Descrição do Mundo", placeholder: "Descreva o universo do personagem", rows: 3 },
                      { key: "recurring_locations", label: "Locais Recorrentes", placeholder: "Ex: Escritório, cozinha, rua de SP" },
                      { key: "recurring_supporting_characters", label: "Personagens Coadjuvantes", placeholder: "Ex: Bob o vizinho, Dona Maria" },
                      { key: "rivals", label: "Rivais", placeholder: "Ex: O Robô Burocrático" },
                      { key: "friends", label: "Amigos", placeholder: "Ex: Luna a gata, Pedrinho" },
                      { key: "narrative_themes", label: "Temas Narrativos", placeholder: "Ex: Choque cultural, humor cotidiano" },
                      { key: "episode_style", label: "Estilo de Episódio", placeholder: "Ex: Slice of life com punchline final" },
                      { key: "canon_rules", label: "Regras de Canon", placeholder: "O que é verdade permanente no universo" },
                      { key: "never_does", label: "O que o personagem NUNCA faria", placeholder: "Ex: Ser cruel, mentir" },
                      { key: "always_does", label: "O que o personagem SEMPRE faz", placeholder: "Ex: Cheirar comida nova, falar 'fascinante'" },
                    ].map((field) => (
                      <div key={field.key} className="space-y-2">
                        <Label>{field.label}</Label>
                        {(field as any).rows ? (
                          <Textarea
                            value={(storyUniverse as any)[field.key]}
                            onChange={(e) => setStoryUniverse({ ...storyUniverse, [field.key]: e.target.value })}
                            placeholder={field.placeholder}
                            rows={(field as any).rows}
                          />
                        ) : (
                          <Input
                            value={(storyUniverse as any)[field.key]}
                            onChange={(e) => setStoryUniverse({ ...storyUniverse, [field.key]: e.target.value })}
                            placeholder={field.placeholder}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Modos de Conteúdo</CardTitle>
                      <p className="text-sm text-muted-foreground">Selecione os tipos de conteúdo que este personagem pode gerar</p>
                    </CardHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {CONTENT_MODES.map((mode) => (
                        <div
                          key={mode.key}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                            contentModes.includes(mode.key)
                              ? "border-primary bg-primary/5"
                              : "border-border/50 hover:border-border"
                          }`}
                          onClick={() => {
                            setContentModes((prev) =>
                              prev.includes(mode.key)
                                ? prev.filter((m) => m !== mode.key)
                                : [...prev, mode.key]
                            );
                          }}
                        >
                          <Checkbox checked={contentModes.includes(mode.key)} />
                          <Label className="cursor-pointer">{mode.label}</Label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {step === 6 && (
                  <div className="space-y-4">
                    <CardHeader className="p-0 pb-4">
                      <CardTitle className="text-lg">Revisão Final</CardTitle>
                      <p className="text-sm text-muted-foreground">Confirme os dados antes de finalizar o personagem</p>
                    </CardHeader>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Card className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">Básico</p>
                        <p className="font-medium">{basics.character_name}</p>
                        <p className="text-sm text-muted-foreground">{basics.category} • {basics.language}</p>
                        {basics.universe_name && <p className="text-sm">Universo: {basics.universe_name}</p>}
                      </Card>
                      <Card className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">Personalidade</p>
                        <p className="text-sm">{personality.archetype || "Não definido"}</p>
                        <p className="text-sm text-muted-foreground">{personality.tone_of_voice || "Tom não definido"}</p>
                      </Card>
                      <Card className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">Visual</p>
                        {anchorPreview && (
                          <img src={anchorPreview} alt="Âncora" className="w-16 h-16 object-cover rounded-md border" />
                        )}
                        <p className="text-sm">Cores: {visual.primary_colors || "Não definidas"}</p>
                        <p className="text-sm">Espécie: {visual.species_type || "Não definida"}</p>
                        {anchorFile && <Badge variant="secondary" className="text-[10px]">📷 Âncora anexada</Badge>}
                      </Card>
                      <Card className="p-4 space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">Style Lock</p>
                        <p className="text-sm">Modo: {styleLock.rendering_mode}</p>
                        <p className="text-sm">Preset: {continuityPreset}</p>
                        <div className="flex flex-wrap gap-1">
                          {styleLock.style_lock && <Badge variant="outline" className="text-[10px]">Estilo</Badge>}
                          {styleLock.palette_lock && <Badge variant="outline" className="text-[10px]">Paleta</Badge>}
                          {styleLock.proportion_lock && <Badge variant="outline" className="text-[10px]">Proporções</Badge>}
                          {styleLock.clothing_lock && <Badge variant="outline" className="text-[10px]">Roupa</Badge>}
                        </div>
                      </Card>
                    </div>
                    <Card className="p-4 space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Modos de Conteúdo</p>
                      <div className="flex flex-wrap gap-1">
                        {contentModes.map((m) => (
                          <Badge key={m} variant="secondary" className="text-xs">
                            {CONTENT_MODES.find((cm) => cm.key === m)?.label || m}
                          </Badge>
                        ))}
                      </div>
                    </Card>
                    {draftProfileId && (
                      <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-sm text-green-700 dark:text-green-400">
                        ✅ Todas as etapas foram salvas no banco de dados. Clique em "Finalizar" para ativar o personagem.
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Navigation */}
            <div className="flex justify-between">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Voltar
                </Button>
                {draftProfileId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDiscardDraft}
                    className="text-muted-foreground text-xs"
                  >
                    Descartar rascunho
                  </Button>
                )}
              </div>
              {step < STEPS.length - 1 ? (
                <Button
                  onClick={handleNextStep}
                  disabled={!canProceed() || isSaving || createCharacter.isPending}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      Salvar e Próximo
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  onClick={handleFinalize}
                  disabled={isSaving || createCharacter.isPending}
                  className="gap-2"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Finalizando...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      Finalizar Personagem
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
