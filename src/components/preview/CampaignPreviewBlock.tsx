import { useState, useEffect } from "react";
import { Sparkles, Info, DollarSign, Eye, Loader2, AlertTriangle, Users, FileText, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RealContentPreview, RealPreviewNotice } from "./RealContentPreview";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SelectedInfluencer {
  id: string;
  name: string;
  handle: string;
  profile_photo_url?: string | null;
  niche?: string;
  followers?: number;
  tier?: string;
}

interface GeneratedPreview {
  influencer_id: string;
  influencer_name: string;
  topic: string;
  caption: string;
  hashtags: string;
  visual_url?: string;
  isLoading: boolean;
}

interface CampaignPreviewBlockProps {
  selectedInfluencers: SelectedInfluencer[];
  companyName: string;
  companyDescription?: string;
  campaignPrompt?: string;
  totalCost?: number;
  postsPerInfluencer?: number;
  onPreviewGenerated?: (previews: GeneratedPreview[]) => void;
  showPricing?: boolean;
}

export function CampaignPreviewBlock({
  selectedInfluencers,
  companyName,
  companyDescription,
  campaignPrompt,
  totalCost,
  postsPerInfluencer = 1,
  onPreviewGenerated,
  showPricing = false
}: CampaignPreviewBlockProps) {
  const [generatedPreviews, setGeneratedPreviews] = useState<GeneratedPreview[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  // Show preview for first 2 influencers max
  const previewInfluencers = selectedInfluencers.slice(0, 2);
  const hasMoreInfluencers = selectedInfluencers.length > 2;

  // Generate real preview content using AI
  const generateRealPreview = async () => {
    if (!companyDescription || !campaignPrompt || previewInfluencers.length === 0) {
      return;
    }

    setIsGenerating(true);
    setHasGenerated(false);

    const previews: GeneratedPreview[] = previewInfluencers.map(inf => ({
      influencer_id: inf.id,
      influencer_name: inf.name,
      topic: "",
      caption: "",
      hashtags: "",
      visual_url: undefined,
      isLoading: true
    }));

    setGeneratedPreviews(previews);

    try {
      // Generate preview content for each influencer using AI
      const LOVABLE_API_KEY = "c16ef80a-e376-4790-b217-c4517cae9f38";
      
      for (let i = 0; i < previewInfluencers.length; i++) {
        const influencer = previewInfluencers[i];
        
        try {
          const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${LOVABLE_API_KEY}`
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash",
              messages: [
                {
                  role: "system",
                  content: `Você é um especialista em marketing de influenciadores. Gere conteúdo para um post de Instagram.
Responda APENAS em JSON válido com este formato:
{
  "topic": "tema curto do post (máx 50 chars)",
  "caption": "legenda do post (150-300 chars, engajadora, com emojis)",
  "hashtags": "#hashtag1 #hashtag2 #hashtag3 (5-8 hashtags relevantes)"
}`
                },
                {
                  role: "user",
                  content: `Gere um post de Instagram para uma campanha.

INFLUENCIADOR: ${influencer.name} (@${influencer.handle})
NICHO: ${influencer.niche || 'Lifestyle'}

MARCA: ${companyName}
DESCRIÇÃO: ${companyDescription}

OBJETIVO: ${campaignPrompt}

Crie um post autêntico que pareça natural para o influenciador, promovendo a marca de forma sutil.`
                }
              ],
              temperature: 0.8
            })
          });

          if (!response.ok) {
            throw new Error("Failed to generate preview");
          }

          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || "";
          
          // Parse JSON response
          let parsed;
          try {
            // Extract JSON from response (may have markdown code blocks)
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              parsed = JSON.parse(jsonMatch[0]);
            } else {
              throw new Error("No JSON found");
            }
          } catch {
            // Fallback content
            parsed = {
              topic: `Parceria incrível com ${companyName}`,
              caption: `Descobri algo incrível e precisava compartilhar com vocês! 🌟 A ${companyName} está simplesmente perfeita. Quem mais ama novidades?`,
              hashtags: `#${companyName.replace(/\s/g, '')} #parceria #publi #novidade #recomendo`
            };
          }

          // Update the specific preview
          setGeneratedPreviews(prev => 
            prev.map((p, idx) => 
              idx === i 
                ? { 
                    ...p, 
                    topic: parsed.topic || p.topic,
                    caption: parsed.caption || p.caption,
                    hashtags: parsed.hashtags || p.hashtags,
                    isLoading: false 
                  } 
                : p
            )
          );

        } catch (error) {
          console.error("Preview generation error:", error);
          // Set fallback content
          setGeneratedPreviews(prev => 
            prev.map((p, idx) => 
              idx === i 
                ? { 
                    ...p, 
                    topic: `Parceria com ${companyName}`,
                    caption: `Descobri algo incrível e precisava compartilhar! 🌟 ${companyName} está simplesmente perfeita.`,
                    hashtags: `#publi #parceria #novidade`,
                    isLoading: false 
                  } 
                : p
            )
          );
        }
      }

      setHasGenerated(true);
      if (onPreviewGenerated) {
        onPreviewGenerated(generatedPreviews);
      }
    } catch (error) {
      console.error("Preview generation error:", error);
      toast.error("Erro ao gerar preview");
    } finally {
      setIsGenerating(false);
    }
  };

  // Auto-generate preview when component mounts with valid data
  useEffect(() => {
    if (companyDescription && campaignPrompt && previewInfluencers.length > 0 && !hasGenerated && !isGenerating) {
      generateRealPreview();
    }
  }, [companyDescription, campaignPrompt, previewInfluencers.length]);
  
  // Calculate estimated pricing
  const calculateEstimatedCost = () => {
    if (totalCost) return totalCost;
    
    // Simple estimation based on influencer count and tier
    let cost = 0;
    selectedInfluencers.forEach(inf => {
      const tierMultiplier = {
        'nano': 50,
        'micro': 100,
        'small': 200,
        'medium': 350,
        'large': 600,
        'mega': 1200
      }[inf.tier || 'medium'] || 200;
      
      cost += tierMultiplier * postsPerInfluencer;
    });
    
    return cost;
  };

  const estimatedCost = calculateEstimatedCost();
  const estimatedReach = selectedInfluencers.reduce((acc, inf) => {
    const baseReach = inf.followers ? Math.floor(inf.followers * 0.15) : 5000;
    return acc + baseReach;
  }, 0);

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Eye className="h-5 w-5 text-primary" />
          Preview Real da Campanha
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Real Preview Notice */}
        <RealPreviewNotice />
        
        {/* Content Previews */}
        <div className={`grid gap-6 pt-2 ${generatedPreviews.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {generatedPreviews.length > 0 ? (
            generatedPreviews.map((preview, idx) => {
              const influencer = previewInfluencers[idx];
              return (
                <div key={preview.influencer_id} className="space-y-2">
                  <p className="text-xs text-muted-foreground text-center font-medium">
                    {preview.influencer_name}
                  </p>
                  <RealContentPreview
                    type="feed"
                    imageUrl={influencer?.profile_photo_url || null}
                    influencerName={preview.influencer_name}
                    handle={influencer?.handle || "influencer"}
                    caption={preview.caption}
                    hashtags={preview.hashtags}
                    topic={preview.topic}
                    isLoading={preview.isLoading}
                  />
                </div>
              );
            })
          ) : (
            // Fallback while waiting for generation
            previewInfluencers.map((influencer) => (
              <div key={influencer.id} className="space-y-2">
                <p className="text-xs text-muted-foreground text-center font-medium">
                  {influencer.name}
                </p>
                <RealContentPreview
                  type="feed"
                  imageUrl={influencer.profile_photo_url || null}
                  influencerName={influencer.name}
                  handle={influencer.handle}
                  isLoading={isGenerating}
                />
              </div>
            ))
          )}
        </div>

        {/* Generation status */}
        {isGenerating && (
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>Gerando preview real com Nossa IA...</span>
          </div>
        )}
        
        {hasMoreInfluencers && (
          <p className="text-xs text-center text-muted-foreground">
            +{selectedInfluencers.length - 2} influenciador(es) selecionado(s)
          </p>
        )}
        
        {/* Regenerate Button */}
        {hasGenerated && (
          <div className="flex justify-center">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={generateRealPreview}
              disabled={isGenerating}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Gerar novo preview
            </Button>
          </div>
        )}
        
        <Separator className="my-4" />
        
        {/* Pricing Table */}
        {showPricing && (
          <>
            <div className="space-y-3">
              <h4 className="font-medium text-sm text-foreground flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" />
                Detalhamento de Custos
              </h4>
              
              <ScrollArea className="max-h-32">
                <div className="space-y-2">
                  {selectedInfluencers.map((inf) => {
                    const tierLabel = {
                      'nano': 'Nano',
                      'micro': 'Micro',
                      'small': 'Pequeno',
                      'medium': 'Médio',
                      'large': 'Grande',
                      'mega': 'Mega'
                    }[inf.tier || 'medium'] || 'Médio';
                    
                    const unitCost = {
                      'nano': 50,
                      'micro': 100,
                      'small': 200,
                      'medium': 350,
                      'large': 600,
                      'mega': 1200
                    }[inf.tier || 'medium'] || 200;
                    
                    return (
                      <div key={inf.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{inf.name}</span>
                          <Badge variant="outline" className="text-xs">{tierLabel}</Badge>
                        </div>
                        <span className="font-semibold">
                          {postsPerInfluencer}x Feed = R$ {(unitCost * postsPerInfluencer).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
            
            <Separator />
          </>
        )}
        
        {/* Campaign Summary */}
        <div className="space-y-3">
          <h4 className="font-medium text-sm text-foreground">Resumo da Campanha</h4>
          
          <div className="grid grid-cols-3 gap-2 text-sm">
            <div className="p-3 rounded-lg bg-muted/50 text-center">
              <Users className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="font-semibold text-foreground">{selectedInfluencers.length}</p>
              <p className="text-xs text-muted-foreground">Influenciadores</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 text-center">
              <FileText className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="font-semibold text-foreground">{selectedInfluencers.length * postsPerInfluencer}</p>
              <p className="text-xs text-muted-foreground">Conteúdos</p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50 text-center">
              <TrendingUp className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="font-semibold text-foreground">
                {estimatedReach >= 1000 ? `${(estimatedReach / 1000).toFixed(0)}K` : estimatedReach}
              </p>
              <p className="text-xs text-muted-foreground">Alcance Est.</p>
            </div>
          </div>
          
          {/* Total Cost */}
          <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-primary" />
                <span className="font-medium text-foreground">Custo Total Estimado</span>
              </div>
              <Badge variant="secondary" className="text-lg font-bold">
                R$ {estimatedCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </Badge>
            </div>
          </div>
        </div>
        
        <Alert className="bg-amber-500/10 border-amber-500/30">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700 dark:text-amber-400">
            Este preview <strong>não consome créditos</strong>. A geração do conteúdo final 
            (sem marca d'água) ocorrerá após a confirmação do pagamento.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
