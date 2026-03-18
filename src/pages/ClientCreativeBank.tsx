import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { useClientFeatureFlags } from "@/hooks/useClientFeatureFlags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import {
  useCreativeAssets,
  useUploadCreativeAsset,
  useDeleteCreativeAsset,
} from "@/hooks/useCreativeAssets";
import {
  ArrowLeft,
  Search,
  Upload,
  Image as ImageIcon,
  Video,
  FileAudio,
  Trash2,
  Download,
  Plus,
  Loader2,
  X,
  Tag,
  Eye,
} from "lucide-react";

const assetTypeIcons: Record<string, typeof ImageIcon> = {
  image: ImageIcon,
  video: Video,
  audio: FileAudio,
};

const channelFormats = [
  { value: "generic", label: "Genérico" },
  { value: "feed", label: "Feed" },
  { value: "story", label: "Story" },
  { value: "reel", label: "Reel" },
  { value: "ads", label: "Anúncio" },
];

export default function ClientCreativeBank() {
  const navigate = useNavigate();
  const { brandClient, isLoading: authLoading } = useBrandClientAuth();

  // Redirect to Agency hub if agency module is enabled
  const { data: featureFlags, isLoading: flagsLoading } = useClientFeatureFlags(brandClient?.id);
  const agencyEnabled = true; // Agency module is always ON

  useEffect(() => {
    if (!flagsLoading && agencyEnabled) {
      navigate("/client/agency", { replace: true });
    }
  }, [flagsLoading, agencyEnabled, navigate]);

  const [searchTerm, setSearchTerm] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Upload form state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadFormat, setUploadFormat] = useState("generic");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: assets, isLoading: assetsLoading } = useCreativeAssets(brandClient?.id, searchTerm);
  const uploadMutation = useUploadCreativeAsset();
  const deleteMutation = useDeleteCreativeAsset();

  const handleUpload = async () => {
    if (!uploadFile || !brandClient?.id) return;

    await uploadMutation.mutateAsync({
      brand_client_id: brandClient.id,
      file: uploadFile,
      title: uploadTitle || uploadFile.name,
      tags: uploadTags.split(",").map((t) => t.trim()).filter(Boolean),
      description: uploadDesc,
      channel_format: uploadFormat,
    });

    // Reset form
    setUploadFile(null);
    setUploadTitle("");
    setUploadTags("");
    setUploadDesc("");
    setUploadFormat("generic");
    setShowUpload(false);
  };

  const handleDelete = (asset: typeof assets extends (infer T)[] ? T : never) => {
    if (!brandClient?.id || !confirm("Remover este arquivo?")) return;
    deleteMutation.mutate({
      id: asset.id,
      brand_client_id: brandClient.id,
      file_url: asset.file_url,
    });
  };

  const isLoading = authLoading || assetsLoading || flagsLoading;

  if (isLoading || agencyEnabled) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-5xl mx-auto py-8 px-4">
          <Skeleton className="h-8 w-48 mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="aspect-square" />)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />

      <main className="container max-w-5xl mx-auto py-8 px-4 space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por título ou descrição..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button onClick={() => setShowUpload(true)}>
            <Plus className="h-4 w-4 mr-1" /> Enviar Arquivo
          </Button>
        </div>

        {/* Upload Form */}
        {showUpload && (
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Enviar Arquivo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* File input */}
              <div className="space-y-2">
                <Label>Arquivo</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setUploadFile(f);
                      if (!uploadTitle) setUploadTitle(f.name.replace(/\.[^/.]+$/, ""));
                    }
                  }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                >
                  {uploadFile ? (
                    <div className="flex items-center justify-center gap-2">
                      <ImageIcon className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm">{uploadFile.name} ({(uploadFile.size / 1024 / 1024).toFixed(1)} MB)</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={(e) => { e.stopPropagation(); setUploadFile(null); }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">Clique ou arraste para enviar</p>
                      <p className="text-xs text-muted-foreground mt-1">Imagens, vídeos ou áudio</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Título</Label>
                  <Input value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder="Nome do arquivo" />
                </div>
                <div className="space-y-2">
                  <Label>Formato</Label>
                  <Select value={uploadFormat} onValueChange={setUploadFormat}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {channelFormats.map((f) => (
                        <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tags (separadas por vírgula)</Label>
                <Input value={uploadTags} onChange={(e) => setUploadTags(e.target.value)} placeholder="marca, produto, campanha..." />
              </div>

              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} placeholder="Descrição breve do conteúdo..." rows={2} />
              </div>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setShowUpload(false)}>Cancelar</Button>
                <Button onClick={handleUpload} disabled={!uploadFile || uploadMutation.isPending}>
                  {uploadMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Upload className="h-4 w-4 mr-1" />}
                  Enviar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Gallery Grid */}
        {(!assets || assets.length === 0) ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Banco de imagens vazio</h3>
              <p className="text-muted-foreground text-center mb-4">
                Envie imagens, vídeos e arquivos de áudio para usar em conteúdos.
              </p>
              <Button onClick={() => setShowUpload(true)}>
                <Plus className="h-4 w-4 mr-1" /> Enviar Primeiro Arquivo
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {assets.map((asset) => {
              const Icon = assetTypeIcons[asset.asset_type] || ImageIcon;
              const isImage = asset.asset_type === "image";

              return (
                <Card key={asset.id} className="overflow-hidden group">
                  {/* Preview */}
                  <div
                    className="aspect-square bg-muted relative cursor-pointer"
                    onClick={() => asset.file_url && setPreviewUrl(asset.file_url)}
                  >
                    {isImage && asset.file_url ? (
                      <img
                        src={asset.file_url}
                        alt={asset.title || ""}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Icon className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}

                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button size="icon" variant="secondary" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setPreviewUrl(asset.file_url); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      {asset.file_url && (
                        <a href={asset.file_url} download target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                          <Button size="icon" variant="secondary" className="h-8 w-8">
                            <Download className="h-4 w-4" />
                          </Button>
                        </a>
                      )}
                      <Button
                        size="icon"
                        variant="destructive"
                        className="h-8 w-8"
                        onClick={(e) => { e.stopPropagation(); handleDelete(asset); }}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Info */}
                  <CardContent className="p-3">
                    <p className="text-sm font-medium truncate">{asset.title || "Sem título"}</p>
                    <div className="flex items-center gap-1 mt-1 flex-wrap">
                      <Badge variant="outline" className="text-xs">{asset.channel_format}</Badge>
                      {asset.tags?.slice(0, 2).map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          <Tag className="h-2.5 w-2.5 mr-0.5" />{tag}
                        </Badge>
                      ))}
                      {(asset.tags?.length || 0) > 2 && (
                        <span className="text-xs text-muted-foreground">+{(asset.tags?.length || 0) - 2}</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Preview Dialog */}
      <Dialog open={!!previewUrl} onOpenChange={() => setPreviewUrl(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Visualização</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            <div className="p-4">
              {previewUrl.match(/\.(mp4|webm|mov)/i) ? (
                <video src={previewUrl} controls className="w-full max-h-[70vh] rounded-lg" />
              ) : previewUrl.match(/\.(mp3|wav|ogg|m4a)/i) ? (
                <audio src={previewUrl} controls className="w-full" />
              ) : (
                <img src={previewUrl} alt="Preview" className="w-full max-h-[70vh] object-contain rounded-lg" />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
