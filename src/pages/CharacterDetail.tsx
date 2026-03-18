import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Sparkles, Upload, Image, BookOpen, Film, Palette, Settings, Brain, Clock } from "lucide-react";
import {
  useCharacterProfile,
  useCharacterReferenceAssets,
  useCharacterSceneMemory,
  useCharacterEpisodeMemory,
  useUploadCharacterAsset,
  useUpdateCharacterProfile,
} from "@/hooks/useCharacterProfiles";

const ASSET_TYPES = [
  { key: "front_full_body", label: "Corpo Inteiro Frontal" },
  { key: "side_reference", label: "Referência Lateral" },
  { key: "expression_reference", label: "Referência de Expressão" },
  { key: "action_pose", label: "Pose de Ação" },
  { key: "extra_1", label: "Extra 1" },
  { key: "extra_2", label: "Extra 2" },
];

export default function CharacterDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: character, isLoading } = useCharacterProfile(id);
  const { data: assets } = useCharacterReferenceAssets(id);
  const { data: scenes } = useCharacterSceneMemory(id);
  const { data: episodes } = useCharacterEpisodeMemory(id);
  const uploadAsset = useUploadCharacterAsset();
  const updateProfile = useUpdateCharacterProfile();
  const [tab, setTab] = useState("overview");

  if (isLoading) {
    return (
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="animate-pulse text-muted-foreground">Carregando personagem...</div>
          </main>
        </div>
      </SidebarProvider>
    );
  }

  if (!character) {
    return (
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-muted-foreground mb-4">Personagem não encontrado</p>
              <Button onClick={() => navigate("/character-studio")}>Voltar</Button>
            </div>
          </main>
        </div>
      </SidebarProvider>
    );
  }

  const handleFileUpload = async (assetType: string, file: File) => {
    if (!id) return;
    await uploadAsset.mutateAsync({
      characterProfileId: id,
      file,
      assetType,
      sortOrder: ASSET_TYPES.findIndex((a) => a.key === assetType),
    });
  };

  const personality = character.personality_json || {};
  const visual = character.visual_identity_json || {};
  const styleLock = character.style_lock_json || {};
  const storyUniverse = character.story_universe_json || {};
  const continuityControls = character.continuity_controls_json || {};
  const contentModes = Array.isArray(character.content_modes_json)
    ? character.content_modes_json
    : Array.isArray((character.content_modes_json as any)?.supported_modes)
      ? (character.content_modes_json as any).supported_modes
      : [];

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-6xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate("/character-studio")}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-foreground">{character.character_name}</h1>
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    Character
                  </Badge>
                  <Badge variant={character.status === "active" ? "default" : "secondary"}>
                    {character.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {character.category} • {character.universe_name || "Sem universo"} • {character.continuity_preset}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() =>
                  updateProfile.mutate({
                    id: character.id,
                    status: character.status === "active" ? "draft" : "active",
                  } as any)
                }
              >
                {character.status === "active" ? "Desativar" : "Ativar"}
              </Button>
            </div>

            {/* Tabs */}
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full justify-start overflow-x-auto">
                <TabsTrigger value="overview" className="gap-1.5"><Sparkles className="h-3 w-3" />Overview</TabsTrigger>
                <TabsTrigger value="identity" className="gap-1.5"><Palette className="h-3 w-3" />Identity</TabsTrigger>
                <TabsTrigger value="story" className="gap-1.5"><BookOpen className="h-3 w-3" />Story Universe</TabsTrigger>
                <TabsTrigger value="content" className="gap-1.5"><Film className="h-3 w-3" />Content</TabsTrigger>
                <TabsTrigger value="comic" className="gap-1.5"><Image className="h-3 w-3" />Comic Engine</TabsTrigger>
                <TabsTrigger value="memory" className="gap-1.5"><Brain className="h-3 w-3" />Scene Memory</TabsTrigger>
                <TabsTrigger value="settings" className="gap-1.5"><Settings className="h-3 w-3" />Settings</TabsTrigger>
              </TabsList>

              {/* OVERVIEW */}
              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="md:col-span-2">
                    <CardHeader><CardTitle className="text-base">Sobre</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-sm">{character.public_bio || character.short_description || "Sem descrição"}</p>
                      {character.backstory && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Backstory</p>
                          <p className="text-sm text-muted-foreground">{character.backstory}</p>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <p className="text-xs text-muted-foreground">Arquétipo</p>
                          <p className="text-sm font-medium">{personality.archetype || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Tom de Voz</p>
                          <p className="text-sm font-medium">{personality.tone_of_voice || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Humor</p>
                          <p className="text-sm font-medium">{personality.humor_style || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Bordões</p>
                          <p className="text-sm font-medium">{personality.catchphrases || "—"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <div className="space-y-4">
                    <Card>
                      <CardHeader><CardTitle className="text-base">Style Lock</CardTitle></CardHeader>
                      <CardContent className="space-y-2">
                        <p className="text-sm"><span className="text-muted-foreground">Renderização:</span> {styleLock.rendering_mode || "—"}</p>
                        <p className="text-sm"><span className="text-muted-foreground">Expressão:</span> {styleLock.expression_bias || "—"}</p>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {styleLock.style_lock && <Badge variant="outline" className="text-[10px]">Estilo</Badge>}
                          {styleLock.palette_lock && <Badge variant="outline" className="text-[10px]">Paleta</Badge>}
                          {styleLock.proportion_lock && <Badge variant="outline" className="text-[10px]">Proporções</Badge>}
                          {styleLock.clothing_lock && <Badge variant="outline" className="text-[10px]">Roupa</Badge>}
                          {styleLock.accessory_lock && <Badge variant="outline" className="text-[10px]">Acessórios</Badge>}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader><CardTitle className="text-base">Modos Ativos</CardTitle></CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-1">
                          {contentModes.map((m: string) => (
                            <Badge key={m} variant="secondary" className="text-[10px]">{m.replace(/_/g, " ")}</Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </TabsContent>

              {/* IDENTITY (Character Anchor Pack) */}
              <TabsContent value="identity" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Character Anchor Pack</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Múltiplas referências visuais para estabilizar a identidade. Quanto mais referências, mais consistente.
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                      {ASSET_TYPES.map((assetType) => {
                        const existing = (assets || []).find((a: any) => a.asset_type === assetType.key);
                        return (
                          <div key={assetType.key} className="space-y-2">
                            <Label className="text-xs">{assetType.label}</Label>
                            <div className="aspect-square border-2 border-dashed border-border/50 rounded-lg relative overflow-hidden flex items-center justify-center bg-muted/30 hover:border-primary/30 transition-colors">
                              {existing ? (
                                <img src={existing.file_url} alt={assetType.label} className="w-full h-full object-cover" />
                              ) : (
                                <label className="cursor-pointer flex flex-col items-center gap-1 text-muted-foreground p-2">
                                  <Upload className="h-5 w-5" />
                                  <span className="text-[10px] text-center">Upload</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) handleFileUpload(assetType.key, file);
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Identidade Visual</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {Object.entries(visual).filter(([_, v]) => v).map(([key, value]) => (
                        <div key={key}>
                          <p className="text-xs text-muted-foreground">{key.replace(/_/g, " ")}</p>
                          <p className="text-sm font-medium">{value as string}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {character.identity_prompt && (
                  <Card>
                    <CardHeader><CardTitle className="text-base">Identity Prompt (Advanced)</CardTitle></CardHeader>
                    <CardContent>
                      <pre className="text-xs text-muted-foreground whitespace-pre-wrap bg-muted/30 p-3 rounded">{character.identity_prompt}</pre>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* STORY UNIVERSE */}
              <TabsContent value="story" className="space-y-4">
                <Card>
                  <CardHeader><CardTitle className="text-base">Universo Narrativo</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    {Object.entries(storyUniverse).filter(([_, v]) => v).map(([key, value]) => (
                      <div key={key}>
                        <p className="text-xs font-semibold text-muted-foreground uppercase">{key.replace(/_/g, " ")}</p>
                        {Array.isArray(value) ? (
                          <ul className="text-sm mt-1 list-disc list-inside space-y-1">
                            {value.map((item: any, i: number) => (
                              <li key={i}>
                                {typeof item === "object" && item !== null
                                  ? `${item.name}${item.description ? ` — ${item.description}` : ""}`
                                  : String(item)}
                              </li>
                            ))}
                          </ul>
                        ) : typeof value === "object" && value !== null ? (
                          <p className="text-sm mt-1">{JSON.stringify(value)}</p>
                        ) : (
                          <p className="text-sm mt-1">{String(value)}</p>
                        )}
                      </div>
                    ))}
                    {Object.values(storyUniverse).every((v) => !v) && (
                      <p className="text-sm text-muted-foreground">Nenhum dado de universo narrativo definido ainda.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Episódios ({episodes?.length || 0})</CardTitle></CardHeader>
                  <CardContent>
                    {(episodes || []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhum episódio registrado.</p>
                    ) : (
                      <div className="space-y-3">
                        {(episodes || []).map((ep: any) => (
                          <div key={ep.id} className="p-3 border rounded-lg space-y-1">
                            <p className="font-medium text-sm">{ep.episode_title || "Sem título"}</p>
                            {ep.premise && <p className="text-xs text-muted-foreground">{ep.premise}</p>}
                            {ep.canon_notes && <p className="text-xs text-primary/80">Canon: {ep.canon_notes}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* CONTENT GENERATOR */}
              <TabsContent value="content" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Gerador de Conteúdo</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Gere posts, cenas e narrativas mantendo a identidade persistente do personagem
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { mode: "single_post", label: "Post Único", icon: "📸" },
                        { mode: "storytelling_carousel", label: "Carrossel Narrativo", icon: "📖" },
                        { mode: "comic_strip", label: "Tirinha / HQ", icon: "🎨" },
                        { mode: "character_with_humans", label: "Personagem + Humano", icon: "🤝" },
                        { mode: "character_with_cartoons", label: "Personagem + Cartoons", icon: "🎭" },
                        { mode: "brand_campaign", label: "Campanha de Marca", icon: "🏢" },
                        { mode: "educational_scene", label: "Cena Educacional", icon: "📚" },
                        { mode: "humor_scene", label: "Cena de Humor", icon: "😄" },
                        { mode: "narrative_series", label: "Série Narrativa", icon: "🔗" },
                        { mode: "static_episode", label: "Episódio Estático", icon: "🎬" },
                      ].map((item) => {
                        const enabled = contentModes.includes(item.mode);
                        return (
                          <button
                            key={item.mode}
                            disabled={!enabled}
                            className={`p-4 rounded-lg border text-left transition-colors ${
                              enabled
                                ? "border-border hover:border-primary/30 hover:bg-primary/5 cursor-pointer"
                                : "border-border/30 opacity-40 cursor-not-allowed"
                            }`}
                          >
                            <span className="text-2xl">{item.icon}</span>
                            <p className="text-sm font-medium mt-2">{item.label}</p>
                            {!enabled && <p className="text-[10px] text-muted-foreground">Não habilitado</p>}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground italic">
                      A geração de conteúdo usa o Character Identity Engine — pipeline isolado do sistema humano.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* COMIC ENGINE */}
              <TabsContent value="comic" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Comic Engine</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Geração de HQs, tirinhas e sequências visuais narrativas
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { panels: 1, label: "1 Quadro" },
                        { panels: 3, label: "3 Quadros" },
                        { panels: 4, label: "4 Quadros" },
                        { panels: 6, label: "6 Quadros" },
                      ].map((format) => (
                        <button
                          key={format.panels}
                          className="p-4 rounded-lg border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors text-center"
                        >
                          <div className="grid gap-0.5 mx-auto mb-2" style={{
                            gridTemplateColumns: `repeat(${Math.min(format.panels, 3)}, 1fr)`,
                            width: "60px",
                          }}>
                            {[...Array(format.panels)].map((_, i) => (
                              <div key={i} className="aspect-square bg-muted rounded-sm border border-border/30" />
                            ))}
                          </div>
                          <p className="text-sm font-medium">{format.label}</p>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-3 pt-4">
                      <Label>Tipo de Episódio</Label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          "humor curto", "slice of life", "educational", "brand mascot",
                          "fish out of water", "workplace comedy", "product explanation",
                          "absurd comedy", "emotional mini arc",
                        ].map((type) => (
                          <Badge key={type} variant="outline" className="cursor-pointer hover:bg-primary/5 transition-colors">
                            {type}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground italic pt-2">
                      O Comic Engine decompõe a narrativa em painéis com enquadramento, ação, expressão, diálogo e notas de continuidade para cada quadro.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* SCENE MEMORY */}
              <TabsContent value="memory" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Scene Memory ({scenes?.length || 0} cenas)</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Memória visual e narrativa para preservar coerência entre cenas
                    </p>
                  </CardHeader>
                  <CardContent>
                    {(scenes || []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhuma cena registrada ainda. Gere conteúdo para popular a memória.</p>
                    ) : (
                      <div className="space-y-3">
                        {(scenes || []).map((scene: any) => (
                          <div key={scene.id} className="p-3 border rounded-lg space-y-1">
                            <div className="flex items-center gap-2">
                              <Clock className="h-3 w-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {new Date(scene.created_at).toLocaleDateString("pt-BR")}
                              </span>
                              {scene.scene_type && <Badge variant="outline" className="text-[10px]">{scene.scene_type}</Badge>}
                            </div>
                            {scene.scene_summary && <p className="text-sm">{scene.scene_summary}</p>}
                            {scene.continuity_notes && (
                              <p className="text-xs text-primary/80">Continuidade: {scene.continuity_notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* SETTINGS */}
              <TabsContent value="settings" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Continuity Controls</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { key: "preserve_colors", label: "Preservar cores estritamente" },
                        { key: "preserve_proportions", label: "Preservar proporções estritamente" },
                        { key: "preserve_outfit", label: "Preservar roupa padrão" },
                        { key: "allow_expressive_variations", label: "Permitir variações expressivas" },
                        { key: "allow_seasonal_variations", label: "Permitir variações sazonais" },
                        { key: "allow_prop_variations", label: "Permitir variações de props" },
                        { key: "preserve_expression_range", label: "Preservar amplitude de expressão" },
                        { key: "preserve_silhouette", label: "Preservar silhueta corporal" },
                        { key: "preserve_line_style", label: "Preservar estilo de traço" },
                        { key: "preserve_rendering_style", label: "Preservar estilo de renderização" },
                      ].map((control) => (
                        <div key={control.key} className="flex items-center gap-3 p-3 rounded-lg border border-border/50">
                          <input
                            type="checkbox"
                            checked={continuityControls[control.key] ?? true}
                            onChange={() => {
                              const updated = {
                                ...continuityControls,
                                [control.key]: !continuityControls[control.key],
                              };
                              updateProfile.mutate({
                                id: character.id,
                                continuity_controls_json: updated,
                              } as any);
                            }}
                            className="rounded"
                          />
                          <Label className="cursor-pointer text-sm">{control.label}</Label>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Advanced Identity Prompt</CardTitle></CardHeader>
                  <CardContent>
                    <Textarea
                      defaultValue={character.identity_prompt || ""}
                      placeholder="Prompt persistente de identidade do personagem (gerado automaticamente ou editado por power users)"
                      rows={6}
                      onBlur={(e) => {
                        if (e.target.value !== character.identity_prompt) {
                          updateProfile.mutate({
                            id: character.id,
                            identity_prompt: e.target.value,
                          } as any);
                        }
                      }}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
