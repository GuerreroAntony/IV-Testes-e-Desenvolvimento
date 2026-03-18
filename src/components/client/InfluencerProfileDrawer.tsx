import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import { Check, Ban, Sparkles, MessageSquare, Eye, Hash, MousePointerClick } from "lucide-react";
import { displayHandle } from "@/lib/handleUtils";

interface InfluencerProfileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url?: string | null;
    niche?: string | null;
    language?: string | null;
  };
  persona?: {
    bio?: string | null;
    voice_style?: string | null;
    content_pillars?: any | null;
    personality?: string | null;
    do_list?: string | null;
    dont_list?: string | null;
    forbidden_topics?: string | null;
    hashtag_rules?: string | null;
    cta_style?: string | null;
    visual_guidelines?: string | null;
  } | null;
}

export function InfluencerProfileDrawer({
  open,
  onOpenChange,
  influencer,
  persona,
}: InfluencerProfileDrawerProps) {
  // Parse do_list and dont_list
  const doList = persona?.do_list?.split("\n").filter(Boolean).slice(0, 6) || [];
  const dontList = persona?.dont_list?.split("\n").filter(Boolean).slice(0, 6) || [];

  // Parse content pillars
  let pillars: string[] = [];
  const contentPillars = persona?.content_pillars;
  if (Array.isArray(contentPillars)) {
    pillars = contentPillars.slice(0, 5).map((item: any) => {
      if (typeof item === "string") return item;
      if (typeof item === "object" && item !== null && item.name) return item.name;
      return String(item);
    });
  } else if (typeof contentPillars === "object" && contentPillars !== null) {
    pillars = Object.keys(contentPillars).slice(0, 5);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Perfil do Influenciador
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Left Column: Photo + Identity */}
          <div className="space-y-4">
            {/* Large Profile Photo */}
            <div className="relative bg-muted rounded-lg overflow-hidden flex items-center justify-center aspect-square">
              {influencer.profile_photo_url ? (
                <img
                  src={influencer.profile_photo_url}
                  alt={influencer.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <InfluencerAvatar
                  photoUrl={null}
                  name={influencer.name}
                  size="lg"
                />
              )}
            </div>

            {/* Identity Card */}
            <div className="p-4 bg-muted rounded-lg space-y-3">
              <h3 className="text-xl font-semibold">{influencer.name}</h3>
              <p className="text-sm text-muted-foreground font-mono">
                {displayHandle(influencer.handle)}
              </p>
              <div className="flex flex-wrap gap-2">
                {influencer.niche && <NicheBadge niche={influencer.niche} />}
                {influencer.language && <LanguageBadge language={influencer.language} />}
              </div>
            </div>

            {/* Content Pillars */}
            {pillars.length > 0 && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">Pilares de Conteúdo</p>
                <div className="flex flex-wrap gap-2">
                  {pillars.map((pillar, i) => (
                    <Badge key={i} variant="secondary">
                      {pillar}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Persona Details */}
          <div className="space-y-4">
            {/* Bio */}
            {persona?.bio && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-1">Sobre</p>
                <p className="text-sm leading-relaxed">{persona.bio}</p>
              </div>
            )}

            {/* Personality & Voice */}
            {(persona?.personality || persona?.voice_style) && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">Personalidade e Tom</p>
                <div className="flex flex-wrap gap-2">
                  {persona?.personality && (
                    <Badge variant="outline">{persona.personality}</Badge>
                  )}
                  {persona?.voice_style && (
                    <Badge variant="secondary">
                      <MessageSquare className="h-3 w-3 mr-1" />
                      {persona.voice_style}
                    </Badge>
                  )}
                </div>
              </div>
            )}

            {/* Do's and Don'ts */}
            {(doList.length > 0 || dontList.length > 0) && (
              <div className="grid gap-3 grid-cols-1">
                {doList.length > 0 && (
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-green-500" />
                      O que faz
                    </p>
                    <ul className="space-y-1.5">
                      {doList.map((item, index) => (
                        <li key={index} className="text-sm flex items-start gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500 mt-1.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {dontList.length > 0 && (
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1.5">
                      <Ban className="h-3.5 w-3.5 text-destructive" />
                      O que evita
                    </p>
                    <ul className="space-y-1.5">
                      {dontList.map((item, index) => (
                        <li key={index} className="text-sm flex items-start gap-2 text-muted-foreground">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive/50 mt-1.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Forbidden Topics */}
            {persona?.forbidden_topics && (
              <div className="p-4 bg-destructive/5 border border-destructive/10 rounded-lg">
                <p className="text-sm text-destructive mb-1">⚠️ Tópicos Proibidos</p>
                <p className="text-sm text-muted-foreground">{persona.forbidden_topics}</p>
              </div>
            )}

            {/* Visual Guidelines */}
            {persona?.visual_guidelines && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-1 flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5" />
                  Diretrizes Visuais
                </p>
                <p className="text-sm">{persona.visual_guidelines}</p>
              </div>
            )}

            {/* CTA & Hashtags row */}
            <div className="grid grid-cols-2 gap-3">
              {persona?.cta_style && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                    <MousePointerClick className="h-3 w-3" />
                    CTA
                  </p>
                  <p className="text-sm font-medium">{persona.cta_style}</p>
                </div>
              )}
              {persona?.hashtag_rules && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                    <Hash className="h-3 w-3" />
                    Hashtags
                  </p>
                  <p className="text-sm">{persona.hashtag_rules}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
