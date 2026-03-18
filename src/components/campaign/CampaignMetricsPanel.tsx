import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Users, FileText, Video, Eye, Heart, MessageCircle, 
  Share2, TrendingUp, Calendar, Instagram, Clock, 
  CheckCircle2, AlertCircle, BarChart3
} from "lucide-react";
import { format, differenceInDays, isAfter, isBefore, isWithinInterval } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import { useSimMetrics, formatMetricValue, formatEngagementRate } from "@/hooks/useRealtimeSimMetrics";
import { SimulatedMetricsBadge } from "@/components/metrics/SimulatedMetricsBadge";

interface CampaignMetricsPanelProps {
  campaign: {
    id: string;
    name: string;
    status: string;
    start_date: string | null;
    end_date: string | null;
    created_at: string;
  };
  influencers: any[];
  content: any[];
  isPtBr: boolean;
}

interface MetricCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  subtext?: string;
  trend?: "up" | "down" | "neutral";
  isPlaceholder?: boolean;
}

function MetricCard({ label, value, icon, subtext, trend, isPlaceholder }: MetricCardProps) {
  return (
    <div className={`flex items-center gap-3 p-4 rounded-lg border bg-card ${isPlaceholder ? 'opacity-60' : ''}`}>
      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-2xl font-bold tracking-tight">{value}</p>
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        {subtext && (
          <p className={`text-xs mt-0.5 ${
            trend === 'up' ? 'text-green-500' : 
            trend === 'down' ? 'text-red-500' : 
            'text-muted-foreground'
          }`}>
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}

export function CampaignMetricsPanel({ campaign, influencers, content, isPtBr }: CampaignMetricsPanelProps) {
  const locale = isPtBr ? ptBR : enUS;
  const { data: simMetrics } = useSimMetrics();

  // Get influencer IDs from this campaign
  const influencerIds = useMemo(() => influencers.map(i => i.influencer_id), [influencers]);

  // Calculate campaign status and timeline
  const campaignStatus = useMemo(() => {
    const now = new Date();
    const start = campaign.start_date ? new Date(campaign.start_date) : null;
    const end = campaign.end_date ? new Date(campaign.end_date) : null;

    if (!start && !end) {
      return { status: 'indefinite', label: isPtBr ? 'Sem período definido' : 'No period defined' };
    }

    if (start && end) {
      if (isBefore(now, start)) {
        const daysUntil = differenceInDays(start, now);
        return { 
          status: 'planned', 
          label: isPtBr ? 'Planejada' : 'Planned',
          detail: isPtBr ? `Começa em ${daysUntil} dias` : `Starts in ${daysUntil} days`
        };
      }
      if (isAfter(now, end)) {
        return { 
          status: 'ended', 
          label: isPtBr ? 'Encerrada' : 'Ended',
          detail: isPtBr ? `Encerrou em ${format(end, "dd/MM/yyyy")}` : `Ended on ${format(end, "MM/dd/yyyy")}`
        };
      }
      if (isWithinInterval(now, { start, end })) {
        const daysRemaining = differenceInDays(end, now);
        const totalDays = differenceInDays(end, start);
        const progress = Math.round(((totalDays - daysRemaining) / totalDays) * 100);
        return { 
          status: 'active', 
          label: isPtBr ? 'Ativa' : 'Active',
          detail: isPtBr ? `${daysRemaining} dias restantes` : `${daysRemaining} days remaining`,
          progress
        };
      }
    }

    if (start && isAfter(now, start)) {
      return { status: 'active', label: isPtBr ? 'Ativa' : 'Active' };
    }

    return { status: 'planned', label: isPtBr ? 'Planejada' : 'Planned' };
  }, [campaign.start_date, campaign.end_date, isPtBr]);

  // Calculate content metrics
  const contentMetrics = useMemo(() => {
    const posts = content.filter(c => c.type === 'FeedPost' && c.format !== 'ReelVideo');
    const reels = content.filter(c => c.format === 'ReelVideo');
    const stories = content.filter(c => c.type === 'Story');
    
    const published = content.filter(c => c.status === 'Published');
    const approved = content.filter(c => c.status === 'Approved' || c.status === 'Published');
    const draft = content.filter(c => c.status === 'Draft');

    return {
      total: content.length,
      posts: posts.length,
      reels: reels.length,
      stories: stories.length,
      published: published.length,
      approved: approved.length,
      draft: draft.length,
      publishedPosts: posts.filter(p => p.status === 'Published').length,
      publishedReels: reels.filter(r => r.status === 'Published').length,
      publishedStories: stories.filter(s => s.status === 'Published').length,
    };
  }, [content]);

  // Calculate engagement metrics from simulated data
  const engagementMetrics = useMemo(() => {
    if (!simMetrics) {
      return {
        impressions: 0,
        reach: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        engagementRate: 0,
        totalFollowers: 0,
        isSimulated: true
      };
    }

    // Get metrics for influencers in this campaign
    const campaignMetrics = simMetrics.filter(m => influencerIds.includes(m.influencer_id));
    
    if (campaignMetrics.length === 0) {
      return {
        impressions: 0,
        reach: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        engagementRate: 0,
        totalFollowers: 0,
        isSimulated: true
      };
    }

    return {
      impressions: campaignMetrics.reduce((sum, m) => sum + m.impressions_7d, 0),
      reach: campaignMetrics.reduce((sum, m) => sum + m.reach_7d, 0),
      likes: campaignMetrics.reduce((sum, m) => sum + m.likes_7d, 0),
      comments: campaignMetrics.reduce((sum, m) => sum + m.comments_7d, 0),
      shares: campaignMetrics.reduce((sum, m) => sum + m.shares_7d, 0),
      saves: campaignMetrics.reduce((sum, m) => sum + m.saves_7d, 0),
      engagementRate: campaignMetrics.reduce((sum, m) => sum + m.engagement_rate, 0) / campaignMetrics.length,
      totalFollowers: campaignMetrics.reduce((sum, m) => sum + m.followers_count, 0),
      isSimulated: true
    };
  }, [simMetrics, influencerIds]);

  // Format large numbers
  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'active': return 'default';
      case 'ended': return 'secondary';
      case 'planned': return 'outline';
      default: return 'secondary';
    }
  };

  return (
    <div className="space-y-6">
      {/* Campaign Status & Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              {isPtBr ? "Status da Campanha" : "Campaign Status"}
            </CardTitle>
            <Badge variant={getStatusBadgeVariant(campaignStatus.status)}>
              {campaignStatus.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Date Range */}
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">{isPtBr ? "Período:" : "Period:"}</span>
                <span className="font-medium">
                  {campaign.start_date 
                    ? format(new Date(campaign.start_date), "dd MMM yyyy", { locale }) 
                    : "—"}
                  {" → "}
                  {campaign.end_date 
                    ? format(new Date(campaign.end_date), "dd MMM yyyy", { locale }) 
                    : isPtBr ? "Indefinido" : "Indefinite"}
                </span>
              </div>
              {campaignStatus.detail && (
                <Badge variant="outline" className="text-xs">
                  {campaignStatus.detail}
                </Badge>
              )}
            </div>

            {/* Progress Bar (if campaign is active) */}
            {campaignStatus.progress !== undefined && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{isPtBr ? "Progresso" : "Progress"}</span>
                  <span className="font-medium">{campaignStatus.progress}%</span>
                </div>
                <Progress value={campaignStatus.progress} className="h-2" />
              </div>
            )}

            {/* Quick Stats Row */}
            <div className="grid grid-cols-3 gap-4 pt-2 border-t">
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">{influencers.length}</p>
                <p className="text-xs text-muted-foreground">
                  {isPtBr ? "Influenciadores" : "Influencers"}
                </p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">{contentMetrics.total}</p>
                <p className="text-xs text-muted-foreground">
                  {isPtBr ? "Conteúdos" : "Content Items"}
                </p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">{contentMetrics.published}</p>
                <p className="text-xs text-muted-foreground">
                  {isPtBr ? "Publicados" : "Published"}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content Metrics */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {isPtBr ? "Métricas de Conteúdo" : "Content Metrics"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricCard
              label={isPtBr ? "Posts" : "Posts"}
              value={contentMetrics.posts}
              icon={<FileText className="h-5 w-5 text-primary" />}
              subtext={`${contentMetrics.publishedPosts} ${isPtBr ? 'publicados' : 'published'}`}
            />
            <MetricCard
              label="Reels"
              value={contentMetrics.reels}
              icon={<Video className="h-5 w-5 text-primary" />}
              subtext={`${contentMetrics.publishedReels} ${isPtBr ? 'publicados' : 'published'}`}
            />
            <MetricCard
              label="Stories"
              value={contentMetrics.stories}
              icon={<Eye className="h-5 w-5 text-primary" />}
              subtext={`${contentMetrics.publishedStories} ${isPtBr ? 'publicados' : 'published'}`}
            />
            <MetricCard
              label={isPtBr ? "Taxa de Publicação" : "Publish Rate"}
              value={contentMetrics.total > 0 
                ? `${Math.round((contentMetrics.published / contentMetrics.total) * 100)}%` 
                : "0%"}
              icon={<CheckCircle2 className="h-5 w-5 text-primary" />}
              subtext={`${contentMetrics.published}/${contentMetrics.total}`}
            />
          </div>

          {/* Content Pipeline Status */}
          <div className="mt-4 pt-4 border-t">
            <p className="text-sm font-medium mb-3">{isPtBr ? "Pipeline de Conteúdo" : "Content Pipeline"}</p>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{isPtBr ? "Rascunho" : "Draft"}</span>
                  <span>{contentMetrics.draft}</span>
                </div>
                <Progress value={(contentMetrics.draft / Math.max(contentMetrics.total, 1)) * 100} className="h-1.5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{isPtBr ? "Aprovado" : "Approved"}</span>
                  <span>{contentMetrics.approved - contentMetrics.published}</span>
                </div>
                <Progress value={((contentMetrics.approved - contentMetrics.published) / Math.max(contentMetrics.total, 1)) * 100} className="h-1.5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">{isPtBr ? "Publicado" : "Published"}</span>
                  <span>{contentMetrics.published}</span>
                </div>
                <Progress value={(contentMetrics.published / Math.max(contentMetrics.total, 1)) * 100} className="h-1.5" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Engagement Metrics */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              {isPtBr ? "Métricas de Alcance" : "Reach Metrics"}
            </CardTitle>
            <SimulatedMetricsBadge />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <MetricCard
              label={isPtBr ? "Seguidores" : "Followers"}
              value={formatMetricValue(engagementMetrics.totalFollowers)}
              icon={<Users className="h-5 w-5 text-primary" />}
            />
            <MetricCard
              label={isPtBr ? "Alcance" : "Reach"}
              value={formatMetricValue(engagementMetrics.reach)}
              icon={<Eye className="h-5 w-5 text-blue-500" />}
            />
            <MetricCard
              label={isPtBr ? "Curtidas" : "Likes"}
              value={formatMetricValue(engagementMetrics.likes)}
              icon={<Heart className="h-5 w-5 text-red-500" />}
            />
            <MetricCard
              label={isPtBr ? "Comentários" : "Comments"}
              value={formatMetricValue(engagementMetrics.comments)}
              icon={<MessageCircle className="h-5 w-5 text-purple-500" />}
            />
            <MetricCard
              label={isPtBr ? "Compartilhamentos" : "Shares"}
              value={formatMetricValue(engagementMetrics.shares)}
              icon={<Share2 className="h-5 w-5 text-orange-500" />}
            />
            <MetricCard
              label={isPtBr ? "Engajamento" : "Engagement"}
              value={formatEngagementRate(engagementMetrics.engagementRate)}
              icon={<TrendingUp className="h-5 w-5 text-green-500" />}
            />
          </div>
        </CardContent>
      </Card>

      {/* Platform Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Instagram className="h-5 w-5 text-primary" />
            {isPtBr ? "Por Plataforma" : "By Platform"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Instagram */}
            <div className="flex items-center justify-between p-3 rounded-lg border bg-gradient-to-r from-pink-500/5 to-purple-500/5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
                  <Instagram className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-medium">Instagram</p>
                  <p className="text-xs text-muted-foreground">
                    {contentMetrics.posts + contentMetrics.reels + contentMetrics.stories} {isPtBr ? "conteúdos" : "items"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{contentMetrics.published}</p>
                <p className="text-xs text-muted-foreground">{isPtBr ? "publicados" : "published"}</p>
              </div>
            </div>

            {/* TikTok (Coming Soon) */}
            <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 opacity-50">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-black flex items-center justify-center">
                  <span className="text-white font-bold text-sm">TT</span>
                </div>
                <div>
                  <p className="font-medium">TikTok</p>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Em breve" : "Coming soon"}
                  </p>
                </div>
              </div>
              <Badge variant="outline">{isPtBr ? "Futuro" : "Future"}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
