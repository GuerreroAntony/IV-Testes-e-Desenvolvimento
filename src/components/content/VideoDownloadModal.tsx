import { useState } from "react";
import { Download, X, Loader2, CheckCircle2, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

interface VideoDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoUrl: string;
  thumbnailUrl?: string | null;
  fileName: string;
  influencerName?: string;
}

export function VideoDownloadModal({
  isOpen,
  onClose,
  videoUrl,
  thumbnailUrl,
  fileName,
  influencerName,
}: VideoDownloadModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      setProgress(10);

      const response = await fetch(videoUrl);
      
      if (!response.ok) throw new Error("Failed to fetch video");

      const contentLength = response.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let receivedLength = 0;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          chunks.push(value);
          receivedLength += value.length;
          
          if (total > 0) {
            setProgress(Math.round((receivedLength / total) * 100));
          } else {
            setProgress((prev) => Math.min(prev + 10, 90));
          }
        }
      }

      const blob = new Blob(chunks as BlobPart[], { type: "video/mp4" });
      const blobUrl = window.URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
      }, 100);

      setProgress(100);
      setCompleted(true);
    } catch (error) {
      console.error("Download error:", error);
      // Fallback to downloadFile utility
      const { downloadFile } = await import("@/lib/downloadUtils");
      await downloadFile(videoUrl, fileName);
      setProgress(100);
      setCompleted(true);
    }
  };

  const handleClose = () => {
    setDownloading(false);
    setProgress(0);
    setCompleted(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md bg-background border-border overflow-hidden">
        {/* Gradient background effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10 pointer-events-none" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        
        <DialogHeader className="relative z-10">
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Film className="h-5 w-5 text-primary" />
            Download do Vídeo
          </DialogTitle>
        </DialogHeader>

        <div className="relative z-10 space-y-6 py-4">
          {/* Video thumbnail preview */}
          <div className="relative rounded-xl overflow-hidden bg-card border border-border aspect-video">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="Video thumbnail"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <Film className="h-12 w-12 text-muted-foreground" />
              </div>
            )}
            
            {/* Overlay with play icon effect */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            
            {/* Download progress overlay */}
            {downloading && !completed && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
                <div className="text-center space-y-2">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                  <p className="text-sm text-muted-foreground">Baixando...</p>
                </div>
              </div>
            )}
            
            {/* Completed overlay */}
            {completed && (
              <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
                <div className="text-center space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-primary mx-auto" />
                  <p className="text-sm text-foreground font-medium">Download concluído!</p>
                </div>
              </div>
            )}
          </div>

          {/* File info */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Arquivo</p>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-card border border-border">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Film className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground truncate">{fileName}</p>
                {influencerName && (
                  <p className="text-xs text-muted-foreground truncate">por {influencerName}</p>
                )}
              </div>
            </div>
          </div>

          {/* Progress bar */}
          {downloading && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Progresso</span>
                <span className="text-primary font-medium">{progress}%</span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
            >
              <X className="h-4 w-4 mr-2" />
              {completed ? "Fechar" : "Cancelar"}
            </Button>
            {!completed && (
              <Button
                onClick={handleDownload}
                disabled={downloading}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                {downloading ? "Baixando..." : "Baixar Vídeo"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
