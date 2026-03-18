import { useState, useRef } from "react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedEmptyState } from "./AnimatedEmptyState";
import { motion, AnimatePresence } from "framer-motion";
import {
  useCreativeAssets,
  useUploadCreativeAsset,
  useDeleteCreativeAsset,
} from "@/hooks/useCreativeAssets";
import {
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

const cardVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { delay: i * 0.06, type: "spring", stiffness: 300, damping: 24 },
  }),
};

export function AgencyInsumos() {
  const { brandClient } = useBrandClientAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadFormat, setUploadFormat] = useState("generic");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: assets, isLoading } = useCreativeAssets(brandClient?.id, searchTerm);
  const uploadMutation = useUploadCreativeAsset();
  const deleteMutation = useDeleteCreativeAsset();

  const handleFileSelect = (f: File) => {
    setUploadFile(f);
    if (!uploadTitle) setUploadTitle(f.name.replace(/\.[^/.]+$/, ""));
  };

  const handleUpload = async () => {
    if (!uploadFile || !brandClient?.id) return;
    await uploadMutation.mutateAsync({
      brand_client_id: brandClient.id,
      file: uploadFile,
      title: uploadTitle || uploadFile.name,
      tags: uploadTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      description: uploadDesc,
      channel_format: uploadFormat,
    });
    setUploadFile(null);
    setUploadTitle("");
    setUploadTags("");
    setUploadDesc("");
    setUploadFormat("generic");
    setShowUpload(false);
  };

  const handleDelete = (asset: any) => {
    if (!brandClient?.id || !confirm("Remover este insumo?")) return;
    deleteMutation.mutate({
      id: asset.id,
      brand_client_id: brandClient.id,
      file_url: asset.file_url,
    });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-square rounded-xl" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h3 className="text-lg font-semibold">Insumos</h3>
        <p className="text-sm text-muted-foreground">
          Logos, produtos, fundos e referências visuais para usar na criação de materiais
        </p>
      </motion.div>

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por título ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setShowUpload(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Enviar Insumo
        </Button>
      </motion.div>

      {/* Upload Form */}
      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="border-primary/30">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 font-semibold">
                  <Upload className="h-5 w-5" />
                  Enviar Insumo
                </div>

                <div className="space-y-2">
                  <Label>Arquivo</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*,audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f);
                    }}
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const f = e.dataTransfer.files[0];
                      if (f) handleFileSelect(f);
                    }}
                    className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
                      isDragging
                        ? "border-primary bg-primary/10 scale-[1.01]"
                        : "hover:border-primary/50 hover:bg-muted/30"
                    }`}
                  >
                    {uploadFile ? (
                      <div className="flex items-center justify-center gap-2">
                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {uploadFile.name} ({(uploadFile.size / 1024 / 1024).toFixed(1)} MB)
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUploadFile(null);
                          }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <motion.div
                        animate={isDragging ? { scale: 1.05 } : { scale: 1 }}
                      >
                        <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                        <p className="text-sm font-medium">Arraste ou clique para enviar</p>
                        <p className="text-xs text-muted-foreground mt-1">Imagens, vídeos ou áudio</p>
                      </motion.div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Título</Label>
                    <Input
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="Nome do arquivo"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Formato</Label>
                    <Select value={uploadFormat} onValueChange={setUploadFormat}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {channelFormats.map((f) => (
                          <SelectItem key={f.value} value={f.value}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Tags (separadas por vírgula)</Label>
                  <Input
                    value={uploadTags}
                    onChange={(e) => setUploadTags(e.target.value)}
                    placeholder="logo, produto, cenário..."
                  />
                </div>

                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={uploadDesc}
                    onChange={(e) => setUploadDesc(e.target.value)}
                    placeholder="Descrição breve..."
                    rows={2}
                    className="resize-none"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setShowUpload(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleUpload} disabled={!uploadFile || uploadMutation.isPending} className="gap-2">
                    {uploadMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    Enviar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gallery Grid */}
      {!assets || assets.length === 0 ? (
        <AnimatedEmptyState
          icon={ImageIcon}
          title="Nenhum insumo"
          description="Envie logos, fotos de produto, fundos e referências visuais para usar nas criações."
          actionLabel="Enviar Primeiro Insumo"
          onAction={() => setShowUpload(true)}
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {assets.map((asset, i) => {
            const Icon = assetTypeIcons[asset.asset_type] || ImageIcon;
            const isImage = asset.asset_type === "image";

            return (
              <motion.div
                key={asset.id}
                custom={i}
                variants={cardVariants}
                initial="hidden"
                animate="visible"
              >
                <Card className="overflow-hidden group">
                  <div
                    className="aspect-square bg-muted relative cursor-pointer"
                    onClick={() => asset.file_url && setPreviewUrl(asset.file_url)}
                  >
                    {isImage && asset.file_url ? (
                      <img
                        src={asset.file_url}
                        alt={asset.title || ""}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Icon className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-4 gap-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-9 w-9 rounded-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewUrl(asset.file_url);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {asset.file_url && (
                        <a
                          href={asset.file_url}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button size="icon" variant="secondary" className="h-9 w-9 rounded-full">
                            <Download className="h-4 w-4" />
                          </Button>
                        </a>
                      )}
                      <Button
                        size="icon"
                        variant="destructive"
                        className="h-9 w-9 rounded-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(asset);
                        }}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <CardContent className="p-3">
                    <p className="text-sm font-medium truncate">{asset.title || "Sem título"}</p>
                    <div className="flex items-center gap-1 mt-1 flex-wrap">
                      <Badge variant="outline" className="text-xs">
                        {asset.channel_format}
                      </Badge>
                      {asset.tags?.slice(0, 2).map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-xs">
                          <Tag className="h-2.5 w-2.5 mr-0.5" />
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Preview Dialog */}
      <Dialog open={!!previewUrl} onOpenChange={() => setPreviewUrl(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Visualização</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4"
            >
              {previewUrl.match(/\.(mp4|webm|mov)/i) ? (
                <video src={previewUrl} controls className="w-full max-h-[70vh] rounded-xl" />
              ) : previewUrl.match(/\.(mp3|wav|ogg|m4a)/i) ? (
                <audio src={previewUrl} controls className="w-full" />
              ) : (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full max-h-[70vh] object-contain rounded-xl"
                />
              )}
            </motion.div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
