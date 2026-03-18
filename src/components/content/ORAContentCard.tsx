import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, RefreshCw, Check, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ORAContentPayload {
  date: string;
  theme: string;
  ora_banner_image_url: string | null;
  ora_banner_copy: string;
  cta_text: string;
  notification_base_copy: string;
  deep_link: string;
  similarity_score?: number | null;
}

interface ORAContentItem {
  id: string;
  date: string;
  status: string;
  payload: ORAContentPayload;
  created_at: string;
  last_error: string | null;
}

interface ORAContentCardProps {
  item: ORAContentItem;
  onResend?: (id: string) => void;
  onRegenerate?: () => void;
  isResending?: boolean;
  isRegenerating?: boolean;
  compact?: boolean;
}

export function ORAContentCard({ item, onResend, onRegenerate, isResending, isRegenerating, compact = false }: ORAContentCardProps) {
  const payload = item.payload;
  
  const statusConfig = {
    sent: { label: "Enviado", variant: "default" as const, icon: Check },
    pending: { label: "Pendente", variant: "secondary" as const, icon: Clock },
    failed: { label: "Falhou", variant: "destructive" as const, icon: AlertCircle },
  };
  
  const status = statusConfig[item.status as keyof typeof statusConfig] || statusConfig.pending;
  const StatusIcon = status.icon;

  // Compact layout for carousel
  if (compact) {
    return (
      <Card className="overflow-hidden border-purple-500/30 bg-gradient-to-br from-purple-950/20 to-background h-full">
        <CardHeader className="p-3 pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-xs font-medium flex items-center gap-1.5 truncate">
              <span className="text-purple-400">ORA</span>
              <span className="text-muted-foreground">•</span>
              <span className="truncate">{format(new Date(item.date), "dd MMM", { locale: ptBR })}</span>
            </CardTitle>
            <Badge variant={status.variant} className="gap-0.5 text-[10px] px-1.5 py-0.5 shrink-0">
              <StatusIcon className="h-2.5 w-2.5" />
              {status.label}
            </Badge>
          </div>
        </CardHeader>
        
        <CardContent className="p-3 pt-0 space-y-2">
          {/* Banner Image - Compact */}
          {payload.ora_banner_image_url && (
            <div className="relative aspect-[4/3] rounded-md overflow-hidden bg-muted">
              <img 
                src={payload.ora_banner_image_url} 
                alt="ORA Banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-1.5 right-1.5 flex gap-1">
                {payload.similarity_score != null && (
                  <Badge className="bg-green-600/90 text-white text-[10px] px-1.5 py-0.5">
                    {(payload.similarity_score * 100).toFixed(0)}%
                  </Badge>
                )}
              </div>
            </div>
          )}
          
          {/* Theme - Compact */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">Tema</p>
            <p className="text-xs font-medium line-clamp-2">{payload.theme}</p>
          </div>
          
          {/* Banner Copy - Compact */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">Copy</p>
            <p className="text-xs italic text-foreground/80 line-clamp-2">"{payload.ora_banner_copy}"</p>
          </div>
          
          {/* Error message if failed */}
          {item.last_error && (
            <div className="p-1.5 bg-destructive/10 rounded text-[10px] text-destructive line-clamp-2">
              {item.last_error}
            </div>
          )}
          
          {/* Actions - Compact */}
          <div className="flex gap-1.5 pt-1 flex-wrap">
            {onRegenerate && (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={onRegenerate}
                disabled={isRegenerating}
                className="gap-1 h-7 text-xs px-2"
              >
                <RefreshCw className={`h-3 w-3 ${isRegenerating ? 'animate-spin' : ''}`} />
                {isRegenerating ? 'Gerando...' : 'Regenerar'}
              </Button>
            )}
            {payload.ora_banner_image_url && (
              <Button 
                size="sm" 
                variant="ghost" 
                asChild
                className="h-7 text-xs px-2"
              >
                <a href={payload.ora_banner_image_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Full layout (original)
  return (
    <Card className="overflow-hidden border-purple-500/30 bg-gradient-to-br from-purple-950/20 to-background">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <span className="text-purple-400">ORA</span>
            <span className="text-muted-foreground">•</span>
            <span>{format(new Date(item.date), "dd MMM yyyy", { locale: ptBR })}</span>
          </CardTitle>
          <Badge variant={status.variant} className="gap-1">
            <StatusIcon className="h-3 w-3" />
            {status.label}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3">
        {/* Banner Image */}
        {payload.ora_banner_image_url && (
          <div className="relative aspect-video rounded-lg overflow-hidden bg-muted">
            <img 
              src={payload.ora_banner_image_url} 
              alt="ORA Banner"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-2 right-2 flex gap-1">
              {payload.similarity_score != null && (
                <Badge className="bg-green-600/90 text-white text-xs">
                  {(payload.similarity_score * 100).toFixed(0)}% match
                </Badge>
              )}
              <Badge className="bg-purple-600/90 text-white text-xs">
                Banner ORA
              </Badge>
            </div>
          </div>
        )}
        
        {/* Theme */}
        <div>
          <p className="text-xs text-muted-foreground mb-1">Tema</p>
          <p className="text-sm font-medium">{payload.theme}</p>
        </div>
        
        {/* Banner Copy */}
        <div>
          <p className="text-xs text-muted-foreground mb-1">Copy do Banner</p>
          <p className="text-sm italic text-foreground/80">"{payload.ora_banner_copy}"</p>
        </div>
        
        {/* Notification */}
        <div>
          <p className="text-xs text-muted-foreground mb-1">Notificação</p>
          <p className="text-sm text-foreground/80">{payload.notification_base_copy}</p>
        </div>
        
        {/* CTA */}
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground">CTA:</p>
          <Badge variant="outline" className="text-xs">{payload.cta_text}</Badge>
        </div>
        
        {/* Error message if failed */}
        {item.last_error && (
          <div className="p-2 bg-destructive/10 rounded text-xs text-destructive">
            {item.last_error}
          </div>
        )}
        
        {/* Actions */}
        <div className="flex gap-2 pt-2 flex-wrap">
          {/* Regenerate button - always visible */}
          {onRegenerate && (
            <Button 
              size="sm" 
              variant="outline" 
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="gap-1"
            >
              <RefreshCw className={`h-3 w-3 ${isRegenerating ? 'animate-spin' : ''}`} />
              {isRegenerating ? 'Gerando...' : 'Regenerar'}
            </Button>
          )}
          
          {item.status === "failed" && onResend && (
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => onResend(item.id)}
              disabled={isResending}
            >
              <RefreshCw className={`h-3 w-3 mr-1 ${isResending ? 'animate-spin' : ''}`} />
              Reenviar
            </Button>
          )}
          {payload.ora_banner_image_url && (
            <Button 
              size="sm" 
              variant="ghost" 
              asChild
            >
              <a href={payload.ora_banner_image_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3 w-3 mr-1" />
                Ver Imagem
              </a>
            </Button>
          )}
        </div>
        
        {/* Timestamp */}
        <p className="text-xs text-muted-foreground">
          Criado: {format(new Date(item.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
        </p>
      </CardContent>
    </Card>
  );
}
