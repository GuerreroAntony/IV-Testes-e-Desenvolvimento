import { useState, useMemo } from "react";
import { Brain, Loader2, Sparkles, Settings2, CheckCircle2, AlertCircle, Users, Lock, History, Info } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { useInfluencers } from "@/hooks/useInfluencers";
import { usePersona } from "@/hooks/usePersonas";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const PersonaEngine = () => {
  const { t, language } = useLanguage();
  const { data: influencers, isLoading } = useInfluencers();
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState<string | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustingInfluencer, setAdjustingInfluencer] = useState<any>(null);
  const [adjustReason, setAdjustReason] = useState("");

  // Count influencers without persona_core
  const influencersWithoutPersona = useMemo(() => {
    return influencers?.filter((i) => i.status === "Active") || [];
  }, [influencers]);

  const handleGeneratePersona = async (
    influencerId: string,
    name: string,
    niche: string,
    tone: string | null
  ) => {
    setGenerating(influencerId);

    try {
      const { data, error } = await supabase.functions.invoke("generate-persona", {
        body: { influencerId, name, niche, tone },
      });

      if (error) throw error;

      if (data?.error) {
        // Check if it's a locked persona error
        if (data.locked) {
          toast.error(t("persona.core_locked_toast"));
          return;
        }
        throw new Error(data.error);
      }

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["persona", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });

      toast.success(`${t("persona.core_generated")} ${name}`);
    } catch (error) {
      console.error("Error generating persona:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : t("persona.fail_generate")
      );
    } finally {
      setGenerating(null);
    }
  };

  const handleAdjustPersona = async () => {
    if (!adjustingInfluencer) return;
    
    setGenerating(adjustingInfluencer.id);
    setAdjustDialogOpen(false);

    try {
      const { data, error } = await supabase.functions.invoke("adjust-persona", {
        body: { 
          influencerId: adjustingInfluencer.id,
          adjustmentReason: adjustReason || (language === "pt-BR" ? "Evolução natural" : "Natural evolution"),
          origin: "manual"
        },
      });

      if (error) throw error;

      if (data?.error) {
        if (data.needsInitialPersona) {
          toast.error(t("persona.generate_initial_first"));
          return;
        }
        throw new Error(data.error);
      }

      queryClient.invalidateQueries({ queryKey: ["persona", adjustingInfluencer.id] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });

      toast.success(data.message || `${t("persona.adjustment_registered")} ${adjustingInfluencer.name}`);
    } catch (error) {
      console.error("Error adjusting persona:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : t("persona.fail_generate")
      );
    } finally {
      setGenerating(null);
      setAdjustReason("");
      setAdjustingInfluencer(null);
    }
  };

  const handleGenerateAll = async () => {
    // Only generate for influencers WITHOUT persona_core
    const needsPersona: any[] = [];
    
    for (const inf of influencersWithoutPersona) {
      // Check if persona exists and is locked
      const { data: persona } = await supabase
        .from("personas")
        .select("bio, persona_core_locked")
        .eq("influencer_id", inf.id)
        .maybeSingle();
      
      if (!persona?.bio || !persona?.persona_core_locked) {
        needsPersona.push(inf);
      }
    }

    if (needsPersona.length === 0) {
      toast.info(t("persona.all_have_core"));
      return;
    }

    setGeneratingAll(true);

    let successCount = 0;
    let errorCount = 0;

    for (const influencer of needsPersona) {
      try {
        setGenerating(influencer.id);

        const { data, error } = await supabase.functions.invoke("generate-persona", {
          body: {
            influencerId: influencer.id,
            name: influencer.name,
            niche: influencer.niche,
            tone: influencer.tone,
          },
        });

        if (error || data?.error) {
          errorCount++;
          console.error(`Error for ${influencer.name}:`, error || data?.error);
        } else {
          successCount++;
        }

        // Small delay between requests to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 1500));
      } catch (error) {
        errorCount++;
        console.error(`Error for ${influencer.name}:`, error);
      }
    }

    setGenerating(null);
    setGeneratingAll(false);

    // Refresh all data
    queryClient.invalidateQueries({ queryKey: ["persona"] });
    queryClient.invalidateQueries({ queryKey: ["activity-logs"] });

    if (errorCount === 0) {
      toast.success(`${successCount} personas geradas e travadas com sucesso!`);
    } else {
      toast.warning(`${successCount} geradas, ${errorCount} falharam`);
    }
  };

  const activeCount = influencers?.filter((i) => i.status === "Active").length || 0;

  return (
    <DashboardLayout>
      <TooltipProvider>
        <div className="space-y-6 animate-fade-in">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Brain className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">{t("persona.title")}</h1>
                <p className="text-muted-foreground text-sm">
                  {t("persona.immutable_short_desc")}
                </p>
              </div>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    onClick={handleGenerateAll}
                    disabled={generatingAll || activeCount === 0}
                    className="gap-2"
                    size="lg"
                  >
                    {generatingAll ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("persona.generating")}
                      </>
                    ) : (
                      <>
                        <Users className="h-4 w-4" />
                        {t("persona.generate_initial")}
                      </>
                    )}
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t("persona.generate_initial_tooltip")}</p>
                <p className="text-xs text-muted-foreground mt-1">{t("persona.existing_not_changed")}</p>
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Info Card */}
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium text-primary">{t("persona.immutable_title")}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("persona.immutable_desc")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Influencers Table */}
          <Card>
            <CardHeader>
              <CardTitle>{t("persona.influencers")}</CardTitle>
              <CardDescription>
                {t("persona.table_desc")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("influencer.name")}</TableHead>
                    <TableHead>{t("influencer.niche")}</TableHead>
                    <TableHead>{t("filter.status")}</TableHead>
                    <TableHead>Persona</TableHead>
                    <TableHead className="text-right">{t("label.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5}>
                          <div className="h-12 bg-muted/50 rounded animate-pulse" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    influencers?.map((influencer) => (
                      <PersonaTableRow
                        key={influencer.id}
                        influencer={influencer}
                        isGenerating={generating === influencer.id}
                        onGenerate={() =>
                          handleGeneratePersona(
                            influencer.id,
                            influencer.name,
                            influencer.niche,
                            influencer.tone
                          )
                        }
                        onAdjust={() => {
                          setAdjustingInfluencer(influencer);
                          setAdjustDialogOpen(true);
                        }}
                      />
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Persona Cards Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {influencers?.map((influencer) => (
              <PersonaDetailCard
                key={influencer.id}
                influencer={influencer}
                isGenerating={generating === influencer.id}
              />
            ))}
          </div>

          {/* Adjust Persona Dialog */}
          <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Settings2 className="h-5 w-5" />
                  {t("persona.adjust_dialog_title")}
                </DialogTitle>
                <DialogDescription>
                  {t("persona.adjust_dialog_desc")}
                </DialogDescription>
              </DialogHeader>
              
              {adjustingInfluencer && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <InfluencerAvatar 
                      photoUrl={adjustingInfluencer.profile_photo_url} 
                      name={adjustingInfluencer.name} 
                      size="sm" 
                    />
                    <div>
                      <p className="font-medium">{adjustingInfluencer.name}</p>
                      <p className="text-sm text-muted-foreground">{adjustingInfluencer.handle}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="adjust-reason">{t("persona.adjust_reason_label")}</Label>
                    <textarea
                      id="adjust-reason"
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      placeholder={t("persona.adjust_reason_placeholder")}
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                    />
                  </div>

                  <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                    <Info className="h-4 w-4 text-amber-600 mt-0.5" />
                    <p className="text-xs text-amber-700">
                      {t("persona.adjust_info")}
                    </p>
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setAdjustDialogOpen(false)}>
                  {t("action.cancel")}
                </Button>
                <Button onClick={handleAdjustPersona} className="gap-2">
                  <Settings2 className="h-4 w-4" />
                  {t("persona.generate_adjustment")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </TooltipProvider>
    </DashboardLayout>
  );
};

interface PersonaTableRowProps {
  influencer: any;
  isGenerating: boolean;
  onGenerate: () => void;
  onAdjust: () => void;
}

function PersonaTableRow({ influencer, isGenerating, onGenerate, onAdjust }: PersonaTableRowProps) {
  const { t } = useLanguage();
  const { data: persona, isLoading } = usePersona(influencer.id);
  const hasPersona = persona?.bio || persona?.voice_style;
  const isLocked = (persona as any)?.persona_core_locked;
  const adjustmentCount = (persona as any)?.adjustment_count || 0;

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <InfluencerAvatar 
            photoUrl={influencer.profile_photo_url} 
            name={influencer.name} 
            size="sm" 
          />
          <div>
            <p className="font-medium">{influencer.name}</p>
            <p className="text-sm text-muted-foreground font-mono">{influencer.handle}</p>
          </div>
        </div>
      </TableCell>
      <TableCell>
        <NicheBadge niche={influencer.niche} />
      </TableCell>
      <TableCell>
        <StatusBadge status={influencer.status.toLowerCase() as any} />
      </TableCell>
      <TableCell>
        {isLoading ? (
          <Badge variant="outline" className="gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            {t("status.loading")}
          </Badge>
        ) : hasPersona && isLocked ? (
          <div className="flex items-center gap-2">
            <Badge className="gap-1 bg-success/10 text-success border-success/20 hover:bg-success/20">
              <Lock className="h-3 w-3" />
              {t("persona.locked")}
            </Badge>
            {adjustmentCount > 0 && (
              <Badge variant="outline" className="gap-1 text-xs">
                <History className="h-3 w-3" />
                {adjustmentCount} {t("persona.adjustment")}{adjustmentCount > 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        ) : hasPersona ? (
          <Badge className="gap-1 bg-amber-500/10 text-amber-600 border-amber-500/20">
            <AlertCircle className="h-3 w-3" />
            {t("persona.not_locked")}
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 border-warning/30 text-warning">
            <AlertCircle className="h-3 w-3" />
            {t("persona.no_persona")}
          </Badge>
        )}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          {!hasPersona || !isLocked ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  onClick={onGenerate}
                  disabled={isGenerating}
                  className="gap-1"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Gerando...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3" />
                      Gerar Persona Core
                    </>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Gera e trava a persona core permanentemente</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onAdjust}
                  disabled={isGenerating}
                  className="gap-1"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Ajustando...
                    </>
                  ) : (
                    <>
                      <Settings2 className="h-3 w-3" />
                      Ajustar Persona
                    </>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Sugere ajustes incrementais sem alterar a identidade core</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

interface PersonaDetailCardProps {
  influencer: any;
  isGenerating: boolean;
}

function PersonaDetailCard({ influencer, isGenerating }: PersonaDetailCardProps) {
  const { data: persona, isLoading } = usePersona(influencer.id);
  const hasPersona = persona?.bio || persona?.voice_style;
  const isLocked = (persona as any)?.persona_core_locked;
  const lockedAt = (persona as any)?.persona_core_locked_at;

  // Show skeleton while loading, hide if no persona after load
  if (isLoading) {
    return (
      <Card className="overflow-hidden animate-pulse">
        <CardHeader className="pb-3 bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-muted" />
            <div className="space-y-2">
              <div className="h-4 w-24 bg-muted rounded" />
              <div className="h-3 w-16 bg-muted rounded" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="h-12 bg-muted rounded" />
          <div className="h-8 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (!hasPersona) return null;

  const pillars = persona?.content_pillars as any[] | null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3 bg-muted/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <InfluencerAvatar 
              photoUrl={influencer.profile_photo_url} 
              name={influencer.name} 
              size="sm" 
            />
            <div>
              <CardTitle className="text-base">{influencer.name}</CardTitle>
              <CardDescription className="font-mono text-xs">
                {influencer.handle}
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isLocked && (
              <Badge className="gap-1 bg-success/10 text-success border-success/20">
                <Lock className="h-3 w-3" />
                Locked
              </Badge>
            )}
            <NicheBadge niche={influencer.niche} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        {/* Bio */}
        {persona?.bio && (
          <div>
            <p className="text-xs text-muted-foreground mb-1">Bio</p>
            <p className="text-sm">{persona.bio}</p>
          </div>
        )}

        {/* Voice Style */}
        {persona?.voice_style && (
          <div>
            <p className="text-xs text-muted-foreground mb-1">Voice Style</p>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {persona.voice_style}
            </p>
          </div>
        )}

        {/* Content Pillars */}
        {pillars && pillars.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2">Content Pillars ({pillars.length})</p>
            <div className="flex flex-wrap gap-1">
              {pillars.map((pillar: any, index: number) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {pillar.name}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Locked At */}
        <div className="pt-2 border-t border-border/50 space-y-1">
          {lockedAt && (
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Travada em: {new Date(lockedAt).toLocaleString("pt-BR")}
            </p>
          )}
          {persona?.updated_at && (
            <p className="text-xs text-muted-foreground">
              Atualizado: {new Date(persona.updated_at).toLocaleString("pt-BR")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default PersonaEngine;
