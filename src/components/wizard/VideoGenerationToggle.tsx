import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Video, Image, Sparkles, Clock, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface VideoGenerationToggleProps {
  generateVideos: boolean;
  onToggle: (enabled: boolean) => void;
  disabled?: boolean;
}

export function VideoGenerationToggle({ 
  generateVideos, 
  onToggle,
  disabled = false 
}: VideoGenerationToggleProps) {
  return (
    <Card className={`transition-all ${generateVideos ? 'border-primary ring-2 ring-primary/20' : 'border-border'}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${generateVideos ? 'bg-primary/10' : 'bg-muted'}`}>
              <Video className={`h-5 w-5 ${generateVideos ? 'text-primary' : 'text-muted-foreground'}`} />
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                Gerar Vídeos
                <Badge variant="secondary" className="text-xs">
                  <Sparkles className="h-3 w-3 mr-1" />
                  Premium
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Além das imagens, gere vídeos com lip-sync para cada conteúdo
              </CardDescription>
            </div>
          </div>
          <Switch
            checked={generateVideos}
            onCheckedChange={onToggle}
            disabled={disabled}
          />
        </div>
      </CardHeader>
      
      {generateVideos && (
        <CardContent className="pt-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
              <Image className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs">Imagens estáticas</span>
              <Badge variant="outline" className="ml-auto text-xs">Incluso</Badge>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/10 border border-primary/20">
              <Video className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium">Vídeos com Lip-Sync</span>
              <Badge className="ml-auto text-xs bg-primary">+</Badge>
            </div>
          </div>

          <Alert className="bg-amber-500/10 border-amber-500/20">
            <Clock className="h-4 w-4 text-amber-500" />
            <AlertDescription className="text-xs text-amber-600">
              Vídeos levam mais tempo para gerar (~2-5 min cada). Você receberá uma notificação quando estiverem prontos.
            </AlertDescription>
          </Alert>

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="h-3 w-3 mt-0.5 flex-shrink-0" />
            <span>
              Os vídeos usam a tecnologia HeyGen para sincronização labial realista. 
              Requer que o influenciador tenha uma voz configurada.
            </span>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
