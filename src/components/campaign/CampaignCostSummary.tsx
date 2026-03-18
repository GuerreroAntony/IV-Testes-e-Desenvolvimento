import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Coins,
  Users,
  FileText,
  Video,
  ImageIcon,
  TrendingUp,
  Calendar,
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Eye,
} from "lucide-react";
import { 
  CampaignCostEstimate, 
  InfluencerCostBreakdown, 
  formatCredits, 
  getTierLabel,
  InfluencerTier 
} from "@/lib/b2cCredits";
import { cn } from "@/lib/utils";

interface CampaignCostSummaryProps {
  estimate: CampaignCostEstimate;
  currentBalance: number;
  isSandboxMode: boolean;
  campaignName: string;
  startDate?: string;
  endDate?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function CampaignCostSummary({
  estimate,
  currentBalance,
  isSandboxMode,
  campaignName,
  startDate,
  endDate,
  onConfirm,
  onCancel,
  isLoading = false,
}: CampaignCostSummaryProps) {
  const [showDetails, setShowDetails] = useState(false);
  
  const hasSufficientCredits = currentBalance >= estimate.totalCost;
  const totalContents = estimate.influencerBreakdowns.reduce(
    (acc, b) => acc + b.contents.reduce((a, c) => a + c.count, 0),
    0
  );

  const contentTypeCounts = useMemo(() => {
    const counts = { FeedPost: 0, Story: 0, VideoShort: 0 };
    estimate.influencerBreakdowns.forEach(b => {
      b.contents.forEach(c => {
        if (c.contentType in counts) {
          counts[c.contentType as keyof typeof counts] += c.count;
        }
      });
    });
    return counts;
  }, [estimate]);

  return (
    <Card className="border-2 border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Resumo de Custos</CardTitle>
          </div>
          {isSandboxMode && (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
              <FlaskConical className="h-3 w-3 mr-1" />
              Modo Sandbox
            </Badge>
          )}
        </div>
        <CardDescription>
          Campanha: <span className="font-medium text-foreground">{campaignName}</span>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Sandbox Notice */}
        {isSandboxMode && (
          <Alert className="bg-amber-500/10 border-amber-500/30">
            <FlaskConical className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-700">
              <strong>Modo Sandbox Ativo</strong> - Dados simulados para demonstração. 
              Nenhuma cobrança real será processada.
            </AlertDescription>
          </Alert>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <Users className="h-5 w-5 text-muted-foreground mb-1" />
            <span className="text-2xl font-bold">{estimate.influencerBreakdowns.length}</span>
            <span className="text-xs text-muted-foreground">Influenciadores</span>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <FileText className="h-5 w-5 text-muted-foreground mb-1" />
            <span className="text-2xl font-bold">{totalContents}</span>
            <span className="text-xs text-muted-foreground">Conteúdos</span>
          </div>
          <div className="flex flex-col items-center p-3 bg-muted/50 rounded-lg">
            <Eye className="h-5 w-5 text-muted-foreground mb-1" />
            <span className="text-2xl font-bold">
              {estimate.estimatedReachTotal >= 1000000
                ? `${(estimate.estimatedReachTotal / 1000000).toFixed(1)}M`
                : estimate.estimatedReachTotal >= 1000
                ? `${(estimate.estimatedReachTotal / 1000).toFixed(0)}K`
                : estimate.estimatedReachTotal}
            </span>
            <span className="text-xs text-muted-foreground">Alcance Est.</span>
          </div>
        </div>

        {/* Content Types */}
        <div className="flex flex-wrap gap-2">
          {contentTypeCounts.FeedPost > 0 && (
            <Badge variant="secondary" className="gap-1">
              <ImageIcon className="h-3 w-3" />
              {contentTypeCounts.FeedPost} Posts
            </Badge>
          )}
          {contentTypeCounts.Story > 0 && (
            <Badge variant="secondary" className="gap-1">
              <FileText className="h-3 w-3" />
              {contentTypeCounts.Story} Stories
            </Badge>
          )}
          {contentTypeCounts.VideoShort > 0 && (
            <Badge variant="secondary" className="gap-1">
              <Video className="h-3 w-3" />
              {contentTypeCounts.VideoShort} Reels
            </Badge>
          )}
        </div>

        {/* Schedule */}
        {(startDate || endDate) && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {startDate && `Início: ${new Date(startDate).toLocaleDateString('pt-BR')}`}
              {startDate && endDate && ' • '}
              {endDate && `Fim: ${new Date(endDate).toLocaleDateString('pt-BR')}`}
            </span>
          </div>
        )}

        <Separator />

        {/* Cost Breakdown Toggle */}
        <Button
          variant="ghost"
          className="w-full justify-between"
          onClick={() => setShowDetails(!showDetails)}
        >
          <span>Ver detalhamento por influenciador</span>
          {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>

        {/* Detailed Breakdown */}
        {showDetails && (
          <ScrollArea className="h-48 rounded-md border p-3">
            <div className="space-y-3">
              {estimate.influencerBreakdowns.map((breakdown) => (
                <InfluencerCostCard key={breakdown.influencer.influencerId} breakdown={breakdown} />
              ))}
            </div>
          </ScrollArea>
        )}

        <Separator />

        {/* Cost Summary */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Conteúdos</span>
            <span>{formatCredits(estimate.contentSubtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Taxa de geração</span>
            <span>{formatCredits(estimate.actionCosts.generation)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Taxa de agendamento</span>
            <span>{formatCredits(estimate.actionCosts.scheduling)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-bold text-lg">
            <span>Total</span>
            <span className="text-primary">{formatCredits(estimate.totalCost)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>CPM (custo por mil alcance)</span>
            <span>{formatCredits(estimate.costPerThousandReach)}</span>
          </div>
        </div>

        {/* Balance Check */}
        <Alert className={cn(
          hasSufficientCredits 
            ? "bg-green-500/10 border-green-500/30" 
            : "bg-destructive/10 border-destructive/30"
        )}>
          {hasSufficientCredits ? (
            <Check className="h-4 w-4 text-green-600" />
          ) : (
            <AlertCircle className="h-4 w-4 text-destructive" />
          )}
          <AlertDescription className={hasSufficientCredits ? "text-green-700" : "text-destructive"}>
            <div className="flex justify-between items-center">
              <span>Seu saldo:</span>
              <span className="font-bold">{formatCredits(currentBalance)}</span>
            </div>
            {!hasSufficientCredits && (
              <p className="mt-1 text-sm">
                Faltam {formatCredits(estimate.totalCost - currentBalance)} para confirmar esta campanha.
              </p>
            )}
          </AlertDescription>
        </Alert>
      </CardContent>

      <CardFooter className="flex gap-3">
        <Button variant="outline" onClick={onCancel} className="flex-1">
          Cancelar
        </Button>
        <Button 
          onClick={onConfirm} 
          className="flex-1"
          disabled={!hasSufficientCredits || isLoading}
        >
          {isLoading ? (
            "Processando..."
          ) : (
            <>
              <Coins className="h-4 w-4 mr-2" />
              Confirmar ({formatCredits(estimate.totalCost)})
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}

function InfluencerCostCard({ breakdown }: { breakdown: InfluencerCostBreakdown }) {
  const tierColors: Record<InfluencerTier, string> = {
    nano: 'bg-slate-100 text-slate-700',
    micro: 'bg-blue-100 text-blue-700',
    small: 'bg-green-100 text-green-700',
    medium: 'bg-amber-100 text-amber-700',
    large: 'bg-purple-100 text-purple-700',
    mega: 'bg-rose-100 text-rose-700',
  };

  return (
    <div className="p-2 bg-muted/30 rounded-md">
      <div className="flex items-center justify-between mb-1">
        <span className="font-medium text-sm">{breakdown.influencer.influencerName}</span>
        <Badge className={cn("text-xs", tierColors[breakdown.influencer.tier])}>
          {getTierLabel(breakdown.influencer.tier)}
        </Badge>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
        <TrendingUp className="h-3 w-3" />
        <span>
          {breakdown.influencer.followerCount.toLocaleString()} seguidores • 
          Alcance: {breakdown.influencer.estimatedReach.toLocaleString()}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {breakdown.contents.map((content, idx) => (
          <Badge key={idx} variant="outline" className="text-xs">
            {content.count}x {content.contentType} = {formatCredits(content.totalCost)}
          </Badge>
        ))}
      </div>
      <div className="text-right mt-1">
        <span className="text-sm font-medium">{formatCredits(breakdown.subtotal)}</span>
      </div>
    </div>
  );
}
