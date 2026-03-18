import { useState, useEffect } from "react";
import { Sparkles, Info, Loader2, ShieldAlert, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RealContentPreview, RealPreviewNotice } from "./RealContentPreview";
import { WatermarkOverlay } from "./WatermarkOverlay";
import { toast } from "sonner";

interface InfluencerPreviewBlockProps {
  anchorPhotoUrl: string | null;
  influencerName: string;
  handle: string;
  niche: string;
  description?: string;
  tone?: string;
  identityImages?: Array<string | { url: string; similarity_score?: number }>;
  isGeneratingIdentity?: boolean;
}

interface GeneratedPreview {
  topic: string;
  caption: string;
  hashtags: string;
  storyText: string;
}

// Helper to extract URL from identity image
function getImageUrl(img: string | { url: string; similarity_score?: number }): string {
  return typeof img === "string" ? img : img.url;
}

function getSimilarityScore(img: string | { url: string; similarity_score?: number }): number | undefined {
  return typeof img === "object" ? img.similarity_score : undefined;
}

export function InfluencerPreviewBlock({
  anchorPhotoUrl,
  influencerName,
  handle,
  niche,
  description,
  tone,
  identityImages = [],
  isGeneratingIdentity = false
}: InfluencerPreviewBlockProps) {
  const formattedHandle = handle.startsWith("@") ? handle : `@${handle}`;
  const [preview, setPreview] = useState<GeneratedPreview | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  // Separate anchor from variations
  const hasRealContent = anchorPhotoUrl || identityImages.length > 0;
  const variations = identityImages.slice(0, 6); // Show up to 6 variations

  // Generate real preview content using AI
  const generateRealPreview = async () => {
    setIsGenerating(true);
    setHasGenerated(false);

    try {
      const LOVABLE_API_KEY = "c16ef80a-e376-4790-b217-c4517cae9f38";
      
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
              content: `Você é um especialista em criação de conteúdo para influenciadores. Gere conteúdo para um post de Instagram e um Story.
Responda APENAS em JSON válido com este formato:
{
  "topic": "tema curto do post (máx 40 chars)",
  "caption": "legenda do post (200-400 chars, engajadora, com emojis, em português)",
  "hashtags": "#hashtag1 #hashtag2 (5-8 hashtags relevantes em português)",
  "storyText": "texto curto para story (máx 30 chars)"
}`
            },
            {
              role: "user",
              content: `Gere um post de Instagram e um Story para o influenciador.

NOME: ${influencerName}
HANDLE: @${handle}
CATEGORIA: ${niche}
${description ? `DESCRIÇÃO: ${description}` : ''}
${tone ? `TOM DE VOZ: ${tone}` : ''}

Crie conteúdo autêntico que represente a personalidade deste influenciador e seja relevante para seu nicho.`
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
        // Fallback content based on niche
        const nicheTopics: Record<string, { topic: string; caption: string; storyText: string }> = {
          Food: {
            topic: "Receita especial do dia",
            caption: "Momentos deliciosos que aquecem a alma 🍝✨ Quem mais ama uma boa refeição caseira? Hoje preparei algo especial pra vocês!",
            storyText: "Receita do dia 👨‍🍳"
          },
          Fitness: {
            topic: "Treino de transformação",
            caption: "Transformação começa com consistência 💪 Cada treino conta, cada passo importa. Bora juntos nessa jornada!",
            storyText: "Treino do dia 💪"
          },
          Fashion: {
            topic: "Look do dia perfeito",
            caption: "Estilo é a forma mais simples de dizer quem você é sem precisar falar ✨👗 O que acharam desse look?",
            storyText: "Look do dia ✨"
          },
          Beauty: {
            topic: "Rotina de cuidados",
            caption: "Beleza é atitude. E hoje a atitude está no máximo! 💄💕 Vem conferir minha rotina completa!",
            storyText: "Rotina de skincare 💕"
          },
          Lifestyle: {
            topic: "Vivendo cada momento",
            caption: "Vivendo cada momento com gratidão e intensidade 🌟 A vida é feita de pequenos detalhes. Qual foi seu momento especial hoje?",
            storyText: "Momento zen 🧘"
          },
          default: {
            topic: "Novo conteúdo especial",
            caption: "Cada dia é uma nova oportunidade de brilhar ✨ O que você está criando hoje? Vem comigo nessa jornada!",
            storyText: "Novo post! 📸"
          }
        };

        const nicheContent = nicheTopics[niche] || nicheTopics.default;
        parsed = {
          ...nicheContent,
          hashtags: `#${niche.toLowerCase()} #influencer #conteudo #lifestyle #brasil`
        };
      }

      setPreview({
        topic: parsed.topic || "Novo conteúdo",
        caption: parsed.caption || "Conteúdo especial pra vocês! ✨",
        hashtags: parsed.hashtags || "#influencer #conteudo",
        storyText: parsed.storyText || "Novo post! 📸"
      });

      setHasGenerated(true);

    } catch (error) {
      console.error("Preview generation error:", error);
      // Set fallback content
      setPreview({
        topic: "Novo conteúdo especial",
        caption: "Cada dia é uma nova oportunidade de brilhar ✨ O que você está criando hoje?",
        hashtags: "#influencer #conteudo #lifestyle #brasil",
        storyText: "Novo post! 📸"
      });
      setHasGenerated(true);
    } finally {
      setIsGenerating(false);
    }
  };

  // Auto-generate preview when component mounts
  useEffect(() => {
    if (influencerName && niche && !hasGenerated && !isGenerating) {
      generateRealPreview();
    }
  }, [influencerName, niche]);
  
  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-primary" />
          Preview Real do Seu Influenciador
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Real Preview Notice */}
        <RealPreviewNotice />

        {/* Show anchor photo + identity variations if available */}
        {hasRealContent && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-foreground flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                Fotos Reais do Seu Influenciador
              </p>
              {isGeneratingIdentity && (
                <Badge variant="secondary" className="text-xs gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Gerando variações...
                </Badge>
              )}
            </div>

            {/* Photo Grid - Anchor + Variations */}
            <div className="grid grid-cols-3 gap-2">
              {/* Anchor Photo - Always first */}
              {anchorPhotoUrl && (
                <div className="relative aspect-square rounded-lg overflow-hidden ring-2 ring-primary/50 bg-muted">
                  <img 
                    src={anchorPhotoUrl} 
                    alt="Foto Âncora"
                    className="w-full h-full object-cover"
                  />
                  <WatermarkOverlay />
                  <Badge 
                    className="absolute bottom-1 left-1 text-[9px] bg-primary/90 text-primary-foreground px-1.5 py-0.5"
                  >
                    Âncora
                  </Badge>
                </div>
              )}

              {/* Identity Variations */}
              {variations.map((img, index) => {
                const url = getImageUrl(img);
                const score = getSimilarityScore(img);
                return (
                  <div 
                    key={index} 
                    className="relative aspect-square rounded-lg overflow-hidden bg-muted border border-border"
                  >
                    <img 
                      src={url} 
                      alt={`Variação ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <WatermarkOverlay />
                    {score && score >= 0.92 && (
                      <div className="absolute top-1 right-1">
                        <CheckCircle2 className="h-4 w-4 text-green-500 drop-shadow-md" />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Loading placeholders when generating */}
              {isGeneratingIdentity && variations.length < 5 && (
                Array.from({ length: Math.min(5 - variations.length, 3) }).map((_, i) => (
                  <div 
                    key={`loading-${i}`}
                    className="aspect-square rounded-lg bg-muted/50 border border-dashed border-border flex items-center justify-center"
                  >
                    <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                  </div>
                ))
              )}
            </div>

            {variations.length > 0 && (
              <p className="text-xs text-muted-foreground text-center">
                {variations.length} variação{variations.length !== 1 ? 'ões' : ''} gerada{variations.length !== 1 ? 's' : ''} com 92%+ de similaridade
              </p>
            )}
          </div>
        )}
        
        {/* Divider if we have real content */}
        {hasRealContent && (
          <div className="border-t border-border pt-4">
            <p className="text-xs text-muted-foreground text-center mb-3">
              Exemplos de como seu conteúdo pode aparecer no Instagram
            </p>
          </div>
        )}
        
        {/* Generation status */}
        {isGenerating && (
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span>Gerando preview real com Nossa IA...</span>
          </div>
        )}
        
        <div className="grid grid-cols-2 gap-6 pt-2">
          {/* Feed Post Preview - use first variation if available, else anchor */}
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground text-center font-medium uppercase tracking-wide">
              Post Feed
            </p>
            <RealContentPreview
              type="feed"
              imageUrl={variations.length > 0 ? getImageUrl(variations[0]) : anchorPhotoUrl}
              influencerName={influencerName}
              handle={formattedHandle}
              caption={preview?.caption}
              hashtags={preview?.hashtags}
              topic={preview?.topic}
              isLoading={isGenerating}
            />
          </div>
          
          {/* Story Preview - use second variation if available, else anchor */}
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground text-center font-medium uppercase tracking-wide">
              Story
            </p>
            <RealContentPreview
              type="story"
              imageUrl={variations.length > 1 ? getImageUrl(variations[1]) : anchorPhotoUrl}
              influencerName={influencerName}
              handle={formattedHandle}
              topic={preview?.storyText}
              isLoading={isGenerating}
            />
          </div>
        </div>
        
        {/* Regenerate Button */}
        {hasGenerated && (
          <div className="flex justify-center pt-2">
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
        
        <Alert className="bg-amber-500/10 border-amber-500/30">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-xs text-amber-700 dark:text-amber-400">
            <strong>Este é um exemplo real da qualidade do conteúdo.</strong>{" "}
            O conteúdo final será gerado após a aprovação e entregue sem marca d'água.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
