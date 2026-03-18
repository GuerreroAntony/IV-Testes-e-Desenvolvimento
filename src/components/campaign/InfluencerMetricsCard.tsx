import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  ChevronDown, ChevronUp, FileText, Video, Eye, Heart, 
  MessageCircle, TrendingUp, Trophy, CheckCircle2, Users
} from "lucide-react";
import { useSimMetrics, formatMetricValue, formatEngagementRate } from "@/hooks/useRealtimeSimMetrics";

interface InfluencerMetricsCardProps {
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url?: string;
    niche?: string;
    language?: string;
  };
  content: any[];
  isPtBr: boolean;
}

export function InfluencerMetricsCard({ influencer, content, isPtBr }: InfluencerMetricsCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: simMetrics } = useSimMetrics();

  // Get simulated metrics for this influencer
  const influencerSimMetrics = simMetrics?.find(m => m.influencer_id === influencer.id);

  // Calculate metrics for this influencer
  const posts = content.filter(c => c.type === 'FeedPost' && c.format !== 'ReelVideo');
  const reels = content.filter(c => c.format === 'ReelVideo');
  const stories = content.filter(c => c.type === 'Story');
  const published = content.filter(c => c.status === 'Published');
  const approved = content.filter(c => c.status === 'Approved' || c.status === 'Published');

  // Use simulated metrics or fallback to placeholders
  const metrics = {
    followers: influencerSimMetrics?.followers_count || 0,
    reach: influencerSimMetrics?.reach_7d || 0,
    impressions: influencerSimMetrics?.impressions_7d || 0,
    likes: influencerSimMetrics?.likes_7d || 0,
    comments: influencerSimMetrics?.comments_7d || 0,
    engagementRate: influencerSimMetrics?.engagement_rate || 0,
    bestContent: published[0] || approved[0] || content[0]
  };

  const getStatusBadge = () => {
    if (published.length === content.length) {
      return <Badge variant="default" className="bg-green-500">{isPtBr ? "Publicado" : "Published"}</Badge>;
    }
    if (approved.length === content.length) {
      return <Badge variant="default">{isPtBr ? "Aprovado" : "Approved"}</Badge>;
    }
    if (approved.length > 0) {
      return <Badge variant="secondary">{isPtBr ? "Parcial" : "Partial"}</Badge>;
    }
    return <Badge variant="outline">{isPtBr ? "Pendente" : "Pending"}</Badge>;
  };

  return (
    <Card className="overflow-hidden">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-3 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={influencer.profile_photo_url || ""} />
                  <AvatarFallback>{influencer.name?.charAt(0) || "?"}</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-base">{influencer.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">@{influencer.handle}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {getStatusBadge()}
                <div className="flex items-center gap-4 text-sm">
                  <div className="text-center">
                    <p className="font-semibold flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {formatMetricValue(metrics.followers)}
                    </p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Seguidores" : "Followers"}</p>
                  </div>
                  <div className="text-center">
                    <p className="font-semibold">{content.length}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Itens" : "Items"}</p>
                  </div>
                  <div className="text-center">
                    <p className="font-semibold">{published.length}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Pub." : "Pub."}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="pt-0 border-t">
            <div className="space-y-4 pt-4">
              {/* Content Breakdown */}
              <div>
                <p className="text-sm font-medium mb-2">{isPtBr ? "Conteúdos" : "Content"}</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{posts.length}</p>
                      <p className="text-xs text-muted-foreground">Posts</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <Video className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{reels.length}</p>
                      <p className="text-xs text-muted-foreground">Reels</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                    <Eye className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{stories.length}</p>
                      <p className="text-xs text-muted-foreground">Stories</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Engagement Metrics - Always show simulated */}
              <div>
                <p className="text-sm font-medium mb-2">{isPtBr ? "Métricas Estimadas" : "Estimated Metrics"}</p>
                <div className="grid grid-cols-4 gap-2">
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <Eye className="h-4 w-4 mx-auto text-blue-500 mb-1" />
                    <p className="text-sm font-medium">{formatMetricValue(metrics.impressions)}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Impr." : "Impr."}</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <Heart className="h-4 w-4 mx-auto text-red-500 mb-1" />
                    <p className="text-sm font-medium">{formatMetricValue(metrics.likes)}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Curtidas" : "Likes"}</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <MessageCircle className="h-4 w-4 mx-auto text-purple-500 mb-1" />
                    <p className="text-sm font-medium">{formatMetricValue(metrics.comments)}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Coment." : "Comm."}</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-muted/50">
                    <TrendingUp className="h-4 w-4 mx-auto text-green-500 mb-1" />
                    <p className="text-sm font-medium">{formatEngagementRate(metrics.engagementRate)}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Eng." : "Eng."}</p>
                  </div>
                </div>
              </div>

              {/* Best Performing Content (if any published) */}
              {metrics.bestContent && (
                <div>
                  <p className="text-sm font-medium mb-2 flex items-center gap-1">
                    <Trophy className="h-4 w-4 text-yellow-500" />
                    {isPtBr ? "Destaque" : "Top Content"}
                  </p>
                  <div className="p-3 rounded-lg border bg-gradient-to-r from-yellow-500/5 to-orange-500/5">
                    <div className="flex items-start gap-2">
                      {metrics.bestContent.format === 'ReelVideo' ? (
                        <Video className="h-4 w-4 text-muted-foreground mt-0.5" />
                      ) : (
                        <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{metrics.bestContent.topic || metrics.bestContent.hook_a}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                          {metrics.bestContent.caption_v1}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs flex-shrink-0">
                        {metrics.bestContent.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              )}

              {/* Content Status */}
              <div className="flex items-center justify-between text-sm pt-2 border-t">
                <span className="text-muted-foreground">
                  {isPtBr ? "Status na campanha" : "Campaign status"}
                </span>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span>
                    {published.length}/{content.length} {isPtBr ? "publicados" : "published"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
