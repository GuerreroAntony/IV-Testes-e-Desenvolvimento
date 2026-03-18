import { useState } from "react";
import { Upload, Film, Loader2, X, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { displayHandle } from "@/lib/handleUtils";

interface VideoImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  influencers: any[];
  campaigns?: any[];
  onSuccess?: () => void;
}

export function VideoImportModal({
  open,
  onOpenChange,
  influencers,
  campaigns,
  onSuccess,
}: VideoImportModalProps) {
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("");
  const [selectedCampaign, setSelectedCampaign] = useState<string>("");
  const [contentTheme, setContentTheme] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [generatingCaption, setGeneratingCaption] = useState(false);
  const [generatedCaption, setGeneratedCaption] = useState("");
  const [publishAsReel, setPublishAsReel] = useState(true);
  const [publishAsStory, setPublishAsStory] = useState(false);

  const availableInfluencers = influencers?.filter((i) => i.status === "Active" || i.status === "Paused") || [];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.type.startsWith("video/")) {
        toast.error("Por favor, selecione um arquivo de vídeo válido");
        return;
      }
      if (selectedFile.size > 100 * 1024 * 1024) {
        toast.error("Arquivo muito grande. Máximo 100MB");
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleGenerateCaption = async () => {
    if (!selectedInfluencer) {
      toast.error("Selecione um influenciador primeiro");
      return;
    }

    const influencer = influencers.find((i) => i.id === selectedInfluencer);
    if (!influencer) return;

    setGeneratingCaption(true);

    try {
      const { data, error } = await supabase.functions.invoke("generate-content", {
        body: {
          influencerId: selectedInfluencer,
          name: influencer.name,
          niche: influencer.niche,
          tone: influencer.tone,
          contentType: "VideoShort",
          captionOnly: true,
          theme: contentTheme || undefined,
          skipAutomationCheck: true,
        },
      });

      if (error) throw error;

      if (data?.caption) {
        setGeneratedCaption(data.caption);
        toast.success("Caption gerada!");
      } else if (data?.caption_v1) {
        setGeneratedCaption(data.caption_v1);
        toast.success("Caption gerada!");
      } else {
        setGeneratedCaption(`✨ ${contentTheme || "Novo conteúdo"}\n\n#${influencer.niche.toLowerCase()} #reels`);
      }
    } catch (error) {
      console.error("Caption generation failed:", error);
      const inf = influencers.find((i) => i.id === selectedInfluencer);
      setGeneratedCaption(
        `✨ ${contentTheme || "Novo momento especial"}\n\n#${inf?.niche?.toLowerCase() || "lifestyle"} #reels #viral`
      );
    } finally {
      setGeneratingCaption(false);
    }
  };

  const handleImport = async () => {
    if (!file || !selectedInfluencer) {
      toast.error("Selecione um influenciador e um vídeo");
      return;
    }

    if (!publishAsReel && !publishAsStory) {
      toast.error("Selecione pelo menos um destino: Reel ou Story");
      return;
    }

    setUploading(true);

    try {
      const influencer = influencers.find((i) => i.id === selectedInfluencer);
      if (!influencer) throw new Error("Influencer not found");

      // Get client_id for debit (N:N junction)
      const { data: clientLink } = await supabase
        .from("influencer_clients")
        .select("client_id")
        .eq("influencer_id", selectedInfluencer)
        .limit(1)
        .maybeSingle();
      const clientIdForDebit = clientLink?.client_id || null;

      // 1. Upload video to storage
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "mp4";
      const fileName = `${selectedInfluencer}/${Date.now()}-imported.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("video-shorts")
        .upload(fileName, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("video-shorts")
        .getPublicUrl(fileName);

      const videoUrl = urlData.publicUrl;
      const today = new Date().toISOString().split("T")[0];
      const caption = generatedCaption || `✨ ${contentTheme || "Novo conteúdo"}\n\n#${influencer.niche.toLowerCase()}`;

      const targets: Array<{ type: string; format: string; platformTargets: string[] }> = [];

      if (publishAsReel) {
        targets.push({
          type: "VideoShort",
          format: "ReelVideo",
          platformTargets: ["Instagram Reels", "TikTok", "YouTube Shorts"],
        });
      }

      if (publishAsStory) {
        targets.push({
          type: "Story",
          format: "StoryVideo",
          platformTargets: ["Instagram Stories"],
        });
      }

      let parentId: string | null = null;

      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const isSecond = i === 1;
        const topicSuffix = targets.length > 1
          ? ` (${target.format === "ReelVideo" ? "Reel" : "Story"})`
          : "";

        const { data: inserted, error: insertError } = await supabase
          .from("content_items")
          .insert({
            influencer_id: selectedInfluencer,
            campaign_id: selectedCampaign || null,
            type: target.type as any,
            format: target.format,
            status: "Approved",
            source_type: "imported",
            topic: (contentTheme || "Imported Video") + topicSuffix,
            caption_v1: caption,
            video_asset_url: videoUrl,
            video_status: "Ready",
            visual_status: "VisualGenerated",
            visual_asset_url: videoUrl,
            visual_provider: "ExternalProvider",
            day_key: today,
            language: influencer.language || "pt-BR",
            platform_targets: target.platformTargets,
            approval_status: "AutoApproved",
            parent_content_id: isSecond ? parentId : null,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        if (i === 0) {
          parentId = inserted.id;
        }

        // Debit content delivery via centralized idempotent function
        const { error: debitError } = await supabase.rpc('debit_content_delivery', {
          _content_id: inserted.id,
          _influencer_id: selectedInfluencer,
          _content_type: target.type, // 'VideoShort' or 'Story'
          _source: 'video_import',
          _client_id: clientIdForDebit,
        });

        if (debitError) {
          console.warn('Debit warning (non-blocking):', debitError);
        }
      }

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: selectedInfluencer,
        event_type: "ContentGenerated",
        message: `Video imported as ${targets.map(t => t.format === "ReelVideo" ? "Reel" : "Story").join(" + ")}`,
        payload: {
          source_type: "imported",
          video_url: videoUrl,
          theme: contentTheme,
          targets: targets.map(t => t.format),
        },
      });

      const targetLabel = targets.length === 2 ? "Reel + Story" : targets[0].format === "ReelVideo" ? "Reel" : "Story";
      toast.success(`Vídeo importado como ${targetLabel}!`);

      // Reset form
      setFile(null);
      setSelectedInfluencer("");
      setSelectedCampaign("");
      setContentTheme("");
      setGeneratedCaption("");
      setPublishAsReel(true);
      setPublishAsStory(false);

      onSuccess?.();
      onOpenChange(false);
    } catch (error) {
      console.error("Import failed:", error);
      toast.error("Falha ao importar vídeo");
    } finally {
      setUploading(false);
    }
  };

  const handleClose = () => {
    if (!uploading) {
      setFile(null);
      setSelectedInfluencer("");
      setSelectedCampaign("");
      setContentTheme("");
      setGeneratedCaption("");
      setPublishAsReel(true);
      setPublishAsStory(false);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Film className="h-5 w-5 text-primary" />
            Import Video to Content Factory
          </DialogTitle>
          <DialogDescription>
            Upload a video file to add it as native content for an influencer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Influencer Selection */}
          <div className="space-y-2">
            <Label htmlFor="influencer">Influencer *</Label>
            <Select value={selectedInfluencer} onValueChange={setSelectedInfluencer}>
              <SelectTrigger>
                <SelectValue placeholder="Select influencer" />
              </SelectTrigger>
              <SelectContent>
                {availableInfluencers.map((inf) => (
                  <SelectItem key={inf.id} value={inf.id}>
                    {inf.name} ({displayHandle(inf.handle)}) {inf.status === "Paused" && "(Paused)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Campaign Selection (Optional) */}
          {campaigns && campaigns.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="campaign">Campaign (optional)</Label>
              <Select
                value={selectedCampaign}
                onValueChange={(val) => setSelectedCampaign(val === "none" ? "" : val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No campaign" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No campaign</SelectItem>
                  {campaigns.map((camp) => (
                    <SelectItem key={camp.id} value={camp.id}>
                      {camp.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Content Theme */}
          <div className="space-y-2">
            <Label htmlFor="theme">Content Theme</Label>
            <Input
              id="theme"
              placeholder="e.g., Morning routine, Behind the scenes"
              value={contentTheme}
              onChange={(e) => setContentTheme(e.target.value)}
            />
          </div>

          {/* Publish As (Reel / Story / Both) */}
          <div className="space-y-3">
            <Label>Publicar como *</Label>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={publishAsReel}
                  onCheckedChange={(checked) => setPublishAsReel(!!checked)}
                />
                <span className="text-sm">Reel</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={publishAsStory}
                  onCheckedChange={(checked) => setPublishAsStory(!!checked)}
                />
                <span className="text-sm">Story</span>
              </label>
            </div>
            {publishAsReel && publishAsStory && (
              <div className="flex items-start gap-2 p-2.5 rounded-md bg-muted/50 border text-xs text-muted-foreground">
                <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                <span>Reel e Story são publicações diferentes. Serão criados dois conteúdos separados para publicação independente.</span>
              </div>
            )}
          </div>

          {/* Video Upload */}
          <div className="space-y-2">
            <Label htmlFor="video">Video File *</Label>
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
              {file ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Film className="h-4 w-4 text-primary" />
                    <span className="truncate max-w-[250px]">{file.name}</span>
                    <span className="text-muted-foreground">
                      ({(file.size / 1024 / 1024).toFixed(1)}MB)
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setFile(null)}
                    disabled={uploading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <label className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Click to upload or drag and drop
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    MP4, MOV (max 100MB) • Vertical preferred
                  </p>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={uploading}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Caption Generation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="caption">Caption</Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGenerateCaption}
                disabled={!selectedInfluencer || generatingCaption}
                className="text-xs"
              >
                {generatingCaption ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Generating...
                  </>
                ) : (
                  "Generate from Persona"
                )}
              </Button>
            </div>
            <Textarea
              id="caption"
              placeholder="Caption will be auto-generated based on influencer persona..."
              value={generatedCaption}
              onChange={(e) => setGeneratedCaption(e.target.value)}
              rows={4}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={uploading}>
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={!file || !selectedInfluencer || uploading || (!publishAsReel && !publishAsStory)}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Import Video
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
