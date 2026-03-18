import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Film, Loader2, CheckCircle, AlertCircle, Clock, Download, Play } from "lucide-react";
import { useCinematicJobs } from "@/hooks/useCinematicVideoGeneration";
import { toast } from "sonner";
import { useRef, useState } from "react";

interface CinematicJobsSectionProps {
  campaignId: string;
}

const statusConfig: Record<string, { label: string; icon: any; className: string }> = {
  queued: { label: "Na fila", icon: Clock, className: "bg-yellow-500/10 text-yellow-600" },
  processing: { label: "Gerando...", icon: Loader2, className: "bg-blue-500/10 text-blue-600" },
  success: { label: "Pronto", icon: CheckCircle, className: "bg-green-500/10 text-green-600" },
  failed: { label: "Falhou", icon: AlertCircle, className: "bg-destructive/10 text-destructive" },
};

export function CinematicJobsSection({ campaignId }: CinematicJobsSectionProps) {
  const { data: jobs, isLoading } = useCinematicJobs(campaignId);

  if (isLoading || !jobs || jobs.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-medium">Vídeos Cinematográficos (VEO3)</h3>
        <Badge variant="secondary" className="text-xs">{jobs.length}</Badge>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {jobs.map((job: any) => (
          <CinematicJobCard key={job.id} job={job} />
        ))}
      </div>
    </div>
  );
}

function CinematicJobCard({ job }: { job: any }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const statusInfo = statusConfig[job.status] || statusConfig.queued;
  const StatusIcon = statusInfo.icon;
  const isAnimating = job.status === "processing" || job.status === "queued";

  const handleDownload = async () => {
    if (!job.output_video_url) return;
    toast.info("Preparando download...");
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(job.output_video_url, `cinematic-${job.id}.mp4`);
    toast.success("Download iniciado!");
  };

  return (
    <Card className="overflow-hidden">
      <div className="relative aspect-[9/16] bg-black">
        {job.status === "success" && job.output_video_url ? (
          <video
            ref={videoRef}
            src={job.output_video_url}
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
            onClick={() => {
              const v = videoRef.current;
              if (!v) return;
              if (v.paused) { v.play(); setIsPlaying(true); }
              else { v.pause(); setIsPlaying(false); }
            }}
          />
        ) : isAnimating ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">Gerando vídeo...</p>
          </div>
        ) : job.status === "failed" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <AlertCircle className="h-10 w-10 text-destructive" />
            <p className="text-xs text-destructive text-center px-4 line-clamp-3">
              {job.error_message || "Erro na geração"}
            </p>
          </div>
        ) : null}

        {/* Status badge */}
        <div className="absolute top-2 left-2 z-10">
          <Badge className={statusInfo.className}>
            <StatusIcon className={`h-3 w-3 mr-1 ${isAnimating ? "animate-spin" : ""}`} />
            {statusInfo.label}
          </Badge>
        </div>

        {/* Engine badge */}
        <div className="absolute top-2 right-2 z-10">
          <Badge variant="secondary" className="bg-black/60 text-white text-[10px]">
            VEO3
          </Badge>
        </div>

        {/* Play overlay for ready videos */}
        {job.status === "success" && !isPlaying && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <Play className="h-12 w-12 text-white" />
          </div>
        )}
      </div>

      <CardContent className="p-3 space-y-2">
        <p className="text-xs text-muted-foreground">
          {new Date(job.created_at).toLocaleString("pt-BR")}
        </p>
        {job.status === "success" && job.output_video_url && (
          <Button size="sm" variant="outline" className="w-full gap-2" onClick={handleDownload}>
            <Download className="h-3 w-3" />
            Baixar
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
