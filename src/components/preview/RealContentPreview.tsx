import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal, Play, ShieldAlert } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { WatermarkOverlay } from "./WatermarkOverlay";

interface RealContentPreviewProps {
  type: "feed" | "story";
  imageUrl: string | null;
  influencerName: string;
  handle: string;
  caption?: string;
  hashtags?: string;
  topic?: string;
  isLoading?: boolean;
  className?: string;
}

export function RealContentPreview({
  type,
  imageUrl,
  influencerName,
  handle,
  caption,
  hashtags,
  topic,
  isLoading = false,
  className
}: RealContentPreviewProps) {
  const formattedHandle = handle.startsWith("@") ? handle : `@${handle}`;
  
  if (type === "story") {
    return (
      <div className={cn("relative w-full max-w-[200px] mx-auto", className)}>
        {/* Story Container */}
        <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-gradient-to-b from-black/20 to-black/60 shadow-xl">
          {/* Background Image */}
          {imageUrl ? (
            <img 
              src={imageUrl} 
              alt="Story preview"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-primary/60 flex items-center justify-center">
              {isLoading ? (
                <div className="animate-pulse">
                  <div className="h-12 w-12 rounded-full bg-white/20" />
                </div>
              ) : (
                <Play className="h-12 w-12 text-white/50" />
              )}
            </div>
          )}
          
          {/* Watermark Overlay */}
          <WatermarkOverlay />
          
          {/* Overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60 pointer-events-none" />
          
          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 p-3 z-20">
            {/* Progress bar */}
            <div className="h-0.5 bg-white/30 rounded-full mb-2">
              <div className="h-full w-1/3 bg-white rounded-full" />
            </div>
            
            {/* User info */}
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8 border-2 border-white">
                <AvatarImage src={imageUrl || undefined} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {influencerName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="text-white text-xs font-semibold truncate">{formattedHandle}</p>
                <p className="text-white/70 text-[10px]">Agora</p>
              </div>
            </div>
          </div>
          
          {/* Center content */}
          {topic && (
            <div className="absolute inset-0 flex items-center justify-center z-20">
              <div className="text-center px-4">
                <p className="text-white text-lg font-bold drop-shadow-lg">{topic}</p>
              </div>
            </div>
          )}
          
          {/* Bottom actions */}
          <div className="absolute bottom-0 left-0 right-0 p-3 z-20">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-8 rounded-full border border-white/50 flex items-center px-3">
                <span className="text-white/70 text-xs">Enviar mensagem</span>
              </div>
              <Heart className="h-6 w-6 text-white" />
              <Send className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
        
        {/* Preview indicator */}
        <Badge 
          variant="secondary" 
          className="absolute -top-2 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground border-0 text-[10px] whitespace-nowrap z-30"
        >
          Preview Real
        </Badge>
      </div>
    );
  }
  
  // Feed Post
  return (
    <div className={cn("relative w-full max-w-[320px] mx-auto", className)}>
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-lg">
        {/* Header */}
        <div className="flex items-center gap-3 p-3">
          <Avatar className="h-9 w-9 border-2 border-primary/20">
            <AvatarImage src={imageUrl || undefined} />
            <AvatarFallback className="bg-primary/10 text-primary text-sm">
              {influencerName.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{formattedHandle}</p>
            <p className="text-xs text-muted-foreground">Patrocinado</p>
          </div>
          <MoreHorizontal className="h-5 w-5 text-muted-foreground" />
        </div>
        
        {/* Image with Watermark */}
        <div className="relative aspect-square bg-muted">
          {imageUrl ? (
            <img 
              src={imageUrl} 
              alt="Post preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center">
              {isLoading ? (
                <div className="animate-pulse flex flex-col items-center gap-2">
                  <div className="h-12 w-12 rounded-full bg-primary/20" />
                  <div className="h-4 w-32 rounded bg-primary/20" />
                </div>
              ) : (
                <Play className="h-12 w-12 text-primary/50" />
              )}
            </div>
          )}
          
          {/* Watermark Overlay */}
          <WatermarkOverlay />
        </div>
        
        {/* Actions */}
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-4">
            <Heart className="h-6 w-6 text-foreground" />
            <MessageCircle className="h-6 w-6 text-foreground" />
            <Send className="h-6 w-6 text-foreground" />
            <Bookmark className="h-6 w-6 text-foreground ml-auto" />
          </div>
          
          {/* Likes */}
          <p className="text-sm font-semibold text-foreground">2.847 curtidas</p>
          
          {/* Caption */}
          {caption && (
            <p className="text-sm text-foreground line-clamp-3">
              <span className="font-semibold">{formattedHandle}</span>{" "}
              {caption}
            </p>
          )}
          
          {/* Hashtags */}
          {hashtags && (
            <p className="text-xs text-primary/80 line-clamp-2">
              {hashtags}
            </p>
          )}
          
          {/* Comments */}
          <p className="text-xs text-muted-foreground">Ver todos os 48 comentários</p>
        </div>
      </div>
      
      {/* Preview indicator */}
      <Badge 
        variant="secondary" 
        className="absolute -top-2 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground border-0 text-xs whitespace-nowrap z-10"
      >
        Preview Real
      </Badge>
    </div>
  );
}

interface RealPreviewNoticeProps {
  className?: string;
}

export function RealPreviewNotice({ className }: RealPreviewNoticeProps) {
  return (
    <Alert className={cn("bg-primary/10 border-primary/30", className)}>
      <ShieldAlert className="h-4 w-4 text-primary" />
      <AlertDescription className="text-sm">
        <strong>Este é um exemplo real da qualidade do conteúdo.</strong>{" "}
        A versão final será entregue sem marca d'água após a confirmação.
      </AlertDescription>
    </Alert>
  );
}
