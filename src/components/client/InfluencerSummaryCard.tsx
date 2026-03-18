import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import { User, Eye, ExternalLink, Sparkles } from "lucide-react";
import { displayHandle } from "@/lib/handleUtils";
import { InfluencerProfileDrawer } from "./InfluencerProfileDrawer";

interface InfluencerSummaryCardProps {
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url?: string | null;
    niche?: string | null;
    language?: string | null;
    allow_collabs?: boolean;
    is_available_for_campaigns?: boolean;
  };
  persona?: {
    bio?: string | null;
    voice_style?: string | null;
    content_pillars?: any | null;
    personality?: string | null;
    do_list?: string | null;
    dont_list?: string | null;
  } | null;
  planFrequency?: string | null;
  revenueSharePercent?: number | null;
}

export function InfluencerSummaryCard({
  influencer,
  persona,
  planFrequency,
  revenueSharePercent,
}: InfluencerSummaryCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Extract content pillars/topics from persona
  const contentPillars = persona?.content_pillars;
  let topicsList: string[] = [];
  
  if (Array.isArray(contentPillars)) {
    topicsList = contentPillars.slice(0, 3).map((item: any) => {
      if (typeof item === 'string') return item;
      if (typeof item === 'object' && item !== null && item.name) return item.name;
      return String(item);
    });
  } else if (typeof contentPillars === "object" && contentPillars !== null) {
    topicsList = Object.keys(contentPillars).slice(0, 3);
  }

  // Derive tone from persona
  const tone = persona?.voice_style || persona?.personality || "Padrão";
  
  // Mini bio - use persona bio or create a fallback
  const miniBio = persona?.bio 
    ? (persona.bio.length > 150 ? persona.bio.slice(0, 150) + "..." : persona.bio)
    : `${influencer.name} é o influenciador exclusivo da sua marca, criado para representar sua identidade visual e tom de comunicação.`;

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Seu Influenciador
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Header: Avatar + Name + Handle */}
          <div className="flex items-start gap-4">
            {/* Clickable avatar → opens profile */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative group flex-shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Ver perfil completo"
            >
              <InfluencerAvatar 
                photoUrl={influencer.profile_photo_url} 
                name={influencer.name}
                size="lg"
              />
              {/* Eye overlay on hover */}
              <span className="absolute inset-0 rounded-full bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                <Eye className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
              </span>
            </button>
            <div className="flex-1 min-w-0">
              <h3 className="text-xl font-semibold truncate">{influencer.name}</h3>
              <p className="text-muted-foreground text-sm font-mono">
                {displayHandle(influencer.handle)}
              </p>
              
              {/* Badges Row */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {influencer.niche && <NicheBadge niche={influencer.niche} />}
                {influencer.language && <LanguageBadge language={influencer.language} />}
                {planFrequency && (
                  <Badge variant="secondary" className="text-xs">
                    {planFrequency}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Mini Bio */}
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              {miniBio}
            </p>
          </div>

          {/* Collaborations Section */}
          <div className="pt-4 border-t">
            <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
              <ExternalLink className="h-4 w-4" />
              Colaborações com Outras Marcas
            </h4>
            {influencer.allow_collabs && influencer.is_available_for_campaigns ? (
              <div className="space-y-2">
                <div className="p-3 bg-primary/5 border border-primary/10 rounded-lg">
                  <p className="text-sm">
                    <span className="text-muted-foreground">Campanhas de terceiros: você recebe </span>
                    <span className="font-bold text-primary">{revenueSharePercent || 40}%</span>
                    <span className="text-muted-foreground"> do valor líquido.</span>
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  ⚠️ Campanhas internas da sua marca não geram repasse financeiro.
                </p>
              </div>
            ) : (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Seu influenciador é exclusivo da sua marca. Colaborações com terceiros estão desativadas.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile Drawer */}
      <InfluencerProfileDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        influencer={influencer}
        persona={persona}
      />
    </>
  );
}

// Empty state component when no influencer is linked
export function NoInfluencerCard() {
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <User className="h-5 w-5 text-muted-foreground" />
          Seu Influenciador
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center py-8">
        <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center mb-4">
          <User className="h-10 w-10 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium mb-2">Nenhum influenciador vinculado</h3>
        <p className="text-muted-foreground text-center text-sm mb-4 max-w-md">
          Seu influenciador virtual exclusivo ainda não foi criado ou vinculado à sua conta.
        </p>
        <Button 
          variant="outline"
          onClick={() => setRequestModalOpen(true)}
        >
          Solicitar criação do influenciador
        </Button>

        {/* Simple request modal */}
        {requestModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="max-w-md mx-4">
              <CardHeader>
                <CardTitle>Solicitar Influenciador</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Entre em contato com nossa equipe para solicitar a criação do seu influenciador virtual exclusivo.
                </p>
                <p className="text-sm">
                  📧 <span className="font-medium">contato@influencersos.com</span>
                </p>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => setRequestModalOpen(false)}
                >
                  Fechar
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
