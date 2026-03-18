import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload, Loader2, ZoomIn, Trash2, Image as ImageIcon, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getAdminSessionToken } from "@/lib/adminSession";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface AnchorPhotoSectionProps {
  influencerId: string;
  influencerName: string;
  anchorPhotoUrl?: string | null;
  onUpdate: () => void;
}

export function AnchorPhotoSection({
  influencerId,
  influencerName,
  anchorPhotoUrl,
  onUpdate,
}: AnchorPhotoSectionProps) {
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageCacheKey, setImageCacheKey] = useState(Date.now());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    setImageCacheKey(Date.now());
  }, [anchorPhotoUrl]);

  const handleUploadAnchor = async (file: File) => {
    if (uploading || generating) return;
    setUploading(true);

    try {
      toast.info("Fazendo upload da foto âncora...");
      const fileName = `identity-packs/${influencerId}/anchor-${Date.now()}.${file.name.split('.').pop()}`;
      
      const { error: uploadError } = await supabase.storage
        .from("visual-assets")
        .upload(fileName, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("visual-assets")
        .getPublicUrl(fileName);

      const anchorUrl = publicUrlData.publicUrl;
      const sessionToken = getAdminSessionToken();
      const { data: updateData, error: updateError } = await supabase.functions.invoke("admin-influencers", {
        body: {
          action: "update",
          sessionToken,
          influencerId,
          updates: {
            anchor_face_url: anchorUrl,
            identity_reference_url: anchorUrl,
            profile_photo_url: anchorUrl,
          }
        }
      });

      if (updateError) throw updateError;
      if ((updateData as any)?.error) throw new Error((updateData as any).error);

      await queryClient.invalidateQueries({ queryKey: ["influencer", influencerId] });
      await queryClient.invalidateQueries({ queryKey: ["influencers"] });
      
      toast.success("Foto âncora atualizada com sucesso!");
      setImageCacheKey(Date.now());
      onUpdate();
    } catch (error) {
      console.error("Error uploading anchor:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao fazer upload");
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateWithAI = async () => {
    if (generating || uploading) return;
    setGenerating(true);

    try {
      toast.info("Gerando foto âncora com Nossa IA... Isso pode levar alguns segundos.");

      const { data, error } = await supabase.functions.invoke("generate-anchor-photo", {
        body: { influencerId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      await queryClient.invalidateQueries({ queryKey: ["influencer", influencerId] });
      await queryClient.invalidateQueries({ queryKey: ["influencers"] });

      toast.success("Foto âncora gerada com sucesso!");
      setImageCacheKey(Date.now());
      onUpdate();
    } catch (error) {
      console.error("Error generating anchor photo:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao gerar foto com IA");
    } finally {
      setGenerating(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error("Por favor, selecione uma imagem");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Arquivo muito grande (máx 10MB)");
        return;
      }
      handleUploadAnchor(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAnchor = async () => {
    try {
      const sessionToken = getAdminSessionToken();
      const { data: updateData, error: updateError } = await supabase.functions.invoke("admin-influencers", {
        body: {
          action: "update",
          sessionToken,
          influencerId,
          updates: {
            anchor_face_url: null,
            identity_reference_url: null,
            profile_photo_url: null,
          }
        }
      });

      if (updateError) throw updateError;
      if ((updateData as any)?.error) throw new Error((updateData as any).error);

      await queryClient.invalidateQueries({ queryKey: ["influencer", influencerId] });
      await queryClient.invalidateQueries({ queryKey: ["influencers"] });
      
      toast.success("Foto âncora removida");
      setImageCacheKey(Date.now());
      onUpdate();
    } catch (error) {
      console.error("Error removing anchor:", error);
      toast.error("Erro ao remover âncora");
    }
  };

  const hasAnchor = !!anchorPhotoUrl;
  const isWorking = uploading || generating;
  const anchorUrlWithCacheBuster = anchorPhotoUrl 
    ? `${anchorPhotoUrl}${anchorPhotoUrl.includes('?') ? '&' : '?'}t=${imageCacheKey}`
    : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Foto Âncora
            </CardTitle>
            <CardDescription>
              Foto de referência única para garantir consistência visual
            </CardDescription>
          </div>
          {hasAnchor && (
            <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
              Definida
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/*"
          className="hidden"
        />

        {/* Anchor Photo Display */}
        <div className="flex items-start gap-6">
          {hasAnchor ? (
            <div 
              className="relative rounded-lg overflow-hidden border-2 border-primary cursor-pointer group"
              style={{ width: 200, height: 200 }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelectedImage(anchorPhotoUrl);
              }}
            >
              <img
                src={anchorUrlWithCacheBuster || ''}
                alt={`Âncora de ${influencerName}`}
                key={imageCacheKey}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <ZoomIn className="h-8 w-8 text-white" />
              </div>
            </div>
          ) : (
            <div 
              className={cn(
                "flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 bg-muted/30 transition-all",
                isWorking && "pointer-events-none"
              )}
              style={{ width: 200, height: 200 }}
            >
              {generating ? (
                <>
                  <Sparkles className="h-10 w-10 text-primary animate-pulse mb-3" />
                  <p className="text-sm font-medium text-center">Gerando com IA...</p>
                  <p className="text-xs text-muted-foreground mt-1">Aguarde</p>
                </>
              ) : uploading ? (
                <>
                  <Loader2 className="h-10 w-10 text-primary animate-spin mb-3" />
                  <p className="text-sm font-medium">Enviando...</p>
                </>
              ) : (
                <>
                  <ImageIcon className="h-10 w-10 text-muted-foreground/50 mb-3" />
                  <p className="text-sm font-medium text-center text-muted-foreground">Nenhuma foto definida</p>
                  <p className="text-xs text-muted-foreground mt-1">Use as opções ao lado</p>
                </>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2" style={{ position: 'relative', zIndex: 10 }}>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              disabled={isWorking}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {hasAnchor ? "Trocar Foto" : "Fazer Upload"}
            </Button>

            <Button
              size="sm"
              className="gap-2"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleGenerateWithAI();
              }}
              disabled={isWorking}
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {hasAnchor ? "Regenerar com IA" : "Gerar com Nossa IA"}
            </Button>
            
            {hasAnchor && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2 text-destructive hover:text-destructive"
                    onClick={(e) => e.stopPropagation()}
                    disabled={isWorking}
                  >
                    <Trash2 className="h-4 w-4" />
                    Remover
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remover foto âncora?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Isso removerá a foto de referência. Você precisará fazer upload de uma nova foto ou gerar com IA para produzir conteúdo com o rosto do influenciador.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={handleRemoveAnchor}
                      className="bg-destructive hover:bg-destructive/90"
                    >
                      Remover
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          A foto âncora é usada como referência para gerar conteúdo visual consistente. 
          Você pode fazer upload de uma foto real ou gerar uma com Nossa IA baseada na persona e descrição do influenciador.
        </p>

        {/* Image Lightbox Dialog */}
        <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                Foto Âncora - {influencerName}
              </DialogTitle>
            </DialogHeader>
            {selectedImage && (
              <div className="relative rounded-lg overflow-hidden bg-muted">
                <img
                  src={selectedImage}
                  alt="Foto âncora"
                  className="w-full h-auto max-h-[70vh] object-contain"
                />
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
