import { useState, useRef } from "react";
import { Upload, Loader2, ZoomIn, Trash2, CheckCircle, Image as ImageIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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

type AnchorType = 'closeup' | 'medium' | 'fullbody';

interface AnchorImage {
  type: AnchorType;
  url: string;
  similarity_score?: number;
}

interface MultiAnchorUploadProps {
  influencerId: string;
  influencerName: string;
  anchorImages: AnchorImage[];
  onUpdate: () => void;
}

const ANCHOR_CONFIG: { type: AnchorType; label: string; description: string }[] = [
  { type: 'closeup', label: 'Rosto (Closeup)', description: 'Foto focada no rosto, ideal para posts com foco facial' },
  { type: 'medium', label: 'Meio Corpo', description: 'Foto até a cintura, para posts com mais contexto' },
  { type: 'fullbody', label: 'Corpo Inteiro', description: 'Foto completa, para posts lifestyle e cenários' },
];

export function MultiAnchorUpload({
  influencerId,
  influencerName,
  anchorImages = [],
  onUpdate,
}: MultiAnchorUploadProps) {
  const [uploading, setUploading] = useState<AnchorType | null>(null);
  const [selectedImage, setSelectedImage] = useState<{ url: string; type: AnchorType } | null>(null);
  const fileInputRefs = useRef<Record<AnchorType, HTMLInputElement | null>>({
    closeup: null,
    medium: null,
    fullbody: null,
  });

  const getAnchorByType = (type: AnchorType): AnchorImage | undefined => {
    return anchorImages.find(a => a.type === type);
  };

  const handleUploadAnchor = async (file: File, type: AnchorType) => {
    if (uploading) return;
    
    setUploading(type);

    try {
      toast.info(`Fazendo upload da foto ${ANCHOR_CONFIG.find(c => c.type === type)?.label}...`);

      // Upload to storage
      const fileName = `identity-packs/${influencerId}/anchor-${type}-${Date.now()}.${file.name.split('.').pop()}`;
      
      const { error: uploadError } = await supabase.storage
        .from("visual-assets")
        .upload(fileName, file, {
          contentType: file.type,
          upsert: true
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("visual-assets")
        .getPublicUrl(fileName);

      const anchorUrl = publicUrlData.publicUrl;

      // Get current anchor images
      const { data: influencer, error: fetchError } = await supabase
        .from("influencers")
        .select("anchor_images")
        .eq("id", influencerId)
        .single();

      if (fetchError) throw fetchError;

      // Update anchor_images array
      const currentAnchors: AnchorImage[] = (influencer?.anchor_images as unknown as AnchorImage[]) || [];
      const filteredAnchors = currentAnchors.filter(a => a.type !== type);
      const newAnchor: AnchorImage = { type, url: anchorUrl };
      const updatedAnchors = [...filteredAnchors, newAnchor];

      // Update influencer
      const { error: updateError } = await supabase
        .from("influencers")
        .update({
          anchor_images: JSON.parse(JSON.stringify(updatedAnchors)),
          identity_pack_status: "Ready", // Mark as ready since we have manual anchors
        })
        .eq("id", influencerId);

      if (updateError) throw updateError;

      // If this is the first anchor, also set as profile photo
      if (type === 'closeup' || currentAnchors.length === 0) {
        await supabase
          .from("influencers")
          .update({ profile_photo_url: anchorUrl })
          .eq("id", influencerId);
      }

      toast.success(`Foto ${ANCHOR_CONFIG.find(c => c.type === type)?.label} enviada com sucesso!`);
      onUpdate();
    } catch (error) {
      console.error("Error uploading anchor:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao fazer upload");
    } finally {
      setUploading(null);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>, type: AnchorType) => {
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
      handleUploadAnchor(file, type);
    }
    // Reset input
    if (fileInputRefs.current[type]) {
      fileInputRefs.current[type]!.value = '';
    }
  };

  const handleRemoveAnchor = async (type: AnchorType) => {
    try {
      const { data: influencer, error: fetchError } = await supabase
        .from("influencers")
        .select("anchor_images")
        .eq("id", influencerId)
        .single();

      if (fetchError) throw fetchError;

      const currentAnchors: AnchorImage[] = (influencer?.anchor_images as unknown as AnchorImage[]) || [];
      const updatedAnchors = currentAnchors.filter(a => a.type !== type);

      await supabase
        .from("influencers")
        .update({
          anchor_images: JSON.parse(JSON.stringify(updatedAnchors)),
          identity_pack_status: updatedAnchors.length > 0 ? "Ready" : "None",
        })
        .eq("id", influencerId);

      toast.success("Foto âncora removida");
      onUpdate();
    } catch (error) {
      console.error("Error removing anchor:", error);
      toast.error("Erro ao remover âncora");
    }
  };

  const anchorCount = anchorImages.length;
  const isComplete = anchorCount === 3;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Fotos Âncora (Multi-Anchor)
            </CardTitle>
            <CardDescription>
              Faça upload de 3 fotos de referência para garantir consistência máxima
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isComplete ? (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                Completo ({anchorCount}/3)
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                {anchorCount}/3 âncoras
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Hidden file inputs */}
        {ANCHOR_CONFIG.map(({ type }) => (
          <input
            key={type}
            type="file"
            ref={(el) => { fileInputRefs.current[type] = el; }}
            onChange={(e) => handleFileSelect(e, type)}
            accept="image/*"
            className="hidden"
          />
        ))}

        {/* Anchor Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ANCHOR_CONFIG.map(({ type, label, description }) => {
            const anchor = getAnchorByType(type);
            const isUploading = uploading === type;

            return (
              <div 
                key={type}
                className={cn(
                  "relative rounded-lg overflow-hidden border-2 transition-all",
                  anchor ? "border-primary" : "border-dashed border-muted-foreground/30",
                  !anchor && !isUploading && "hover:border-muted-foreground/50 cursor-pointer"
                )}
                onClick={() => !anchor && !isUploading && fileInputRefs.current[type]?.click()}
              >
                {anchor ? (
                  <>
                    {/* Image */}
                    <div 
                      className="aspect-square relative group cursor-pointer"
                      onClick={() => setSelectedImage({ url: anchor.url, type })}
                    >
                      <img
                        src={anchor.url}
                        alt={label}
                        className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      />
                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Button size="icon" variant="secondary" className="h-8 w-8">
                          <ZoomIn className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {/* Label and actions */}
                    <div className="p-3 bg-background border-t flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{label}</p>
                        <p className="text-xs text-muted-foreground">Âncora definida</p>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRefs.current[type]?.click();
                          }}
                        >
                          <Upload className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remover foto âncora?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Isso removerá a foto {label} das referências.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={() => handleRemoveAnchor(type)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                Remover
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="aspect-square flex flex-col items-center justify-center p-4 bg-muted/30">
                    {isUploading ? (
                      <>
                        <Loader2 className="h-10 w-10 text-primary animate-spin mb-3" />
                        <p className="text-sm font-medium">Enviando...</p>
                      </>
                    ) : (
                      <>
                        <Upload className="h-10 w-10 text-muted-foreground/50 mb-3" />
                        <p className="text-sm font-medium text-center">{label}</p>
                        <p className="text-xs text-muted-foreground text-center mt-1 px-2">
                          {description}
                        </p>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="mt-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRefs.current[type]?.click();
                          }}
                        >
                          Fazer Upload
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          O sistema seleciona automaticamente a melhor âncora baseada no formato do conteúdo gerado.
        </p>

        {/* Image Lightbox Dialog */}
        <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedImage && ANCHOR_CONFIG.find(c => c.type === selectedImage.type)?.label}
                <Badge variant="default">ÂNCORA</Badge>
              </DialogTitle>
            </DialogHeader>
            {selectedImage && (
              <div className="relative rounded-lg overflow-hidden bg-muted">
                <img
                  src={selectedImage.url}
                  alt={selectedImage.type}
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
