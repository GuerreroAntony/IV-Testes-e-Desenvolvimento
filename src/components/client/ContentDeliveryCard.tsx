import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  Image as ImageIcon, 
  Video, 
  Palette,
  FileImage,
  CheckCircle2
} from "lucide-react";

export interface ContentDeliveryBalance {
  static_post: number;
  story: number;
  video: number;
  internal_asset: number;
}

export interface PlanLimits {
  static_posts: number;
  stories: number;
  videos: number;
  internal_assets: number;
}

interface ContentDeliveryCardProps {
  /** Créditos disponíveis (renomeado para "restantes" na UI) */
  balance: ContentDeliveryBalance;
  /** Limites do plano (total mensal) */
  planLimits?: PlanLimits | null;
  /** Nome do plano */
  planName?: string | null;
  /** Mostrar versão compacta */
  compact?: boolean;
}

/**
 * Componente que exibe entregas de conteúdo para o cliente
 * REGRA: Nunca usar a palavra "crédito" - sempre "conteúdo" ou "entrega"
 */
export function ContentDeliveryCard({
  balance,
  planLimits,
  planName,
  compact = false,
}: ContentDeliveryCardProps) {
  // Calculate delivered (consumed) as: limit - remaining
  const getDelivered = (type: keyof ContentDeliveryBalance, limitKey: keyof PlanLimits) => {
    if (!planLimits) return 0;
    const limit = planLimits[limitKey];
    const remaining = balance[type] || 0;
    return Math.max(0, limit - remaining);
  };

  const deliveryItems = [
    {
      key: 'static_post' as const,
      limitKey: 'static_posts' as const,
      label: 'Posts',
      icon: ImageIcon,
      color: 'text-blue-500',
      bgColor: 'bg-blue-50 dark:bg-blue-950',
    },
    {
      key: 'story' as const,
      limitKey: 'stories' as const,
      label: 'Stories',
      icon: FileImage,
      color: 'text-purple-500',
      bgColor: 'bg-purple-50 dark:bg-purple-950',
    },
    {
      key: 'video' as const,
      limitKey: 'videos' as const,
      label: 'Vídeos',
      icon: Video,
      color: 'text-green-500',
      bgColor: 'bg-green-50 dark:bg-green-950',
    },
    {
      key: 'internal_asset' as const,
      limitKey: 'internal_assets' as const,
      label: 'Campanhas',
      icon: Palette,
      color: 'text-orange-500',
      bgColor: 'bg-orange-50 dark:bg-orange-950',
    },
  ];

  if (compact) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {deliveryItems.map(({ key, limitKey, label, icon: Icon, color, bgColor }) => {
          const remaining = balance[key] || 0;
          const total = planLimits?.[limitKey] || 0;
          const delivered = getDelivered(key, limitKey);
          const hasLimit = total > 0;

          return (
            <div 
              key={key}
              className={`p-3 rounded-lg ${bgColor} flex flex-col items-center`}
            >
              <Icon className={`h-5 w-5 mb-1 ${color}`} />
              <span className="text-lg font-bold">
                {hasLimit ? `${remaining}/${total}` : remaining}
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Conteúdos deste Ciclo
            </CardTitle>
            {planName && (
              <CardDescription className="mt-1">
                Plano: <span className="font-medium text-foreground">{planName}</span>
              </CardDescription>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {deliveryItems.map(({ key, limitKey, label, icon: Icon, color, bgColor }) => {
          const remaining = balance[key] || 0;
          const total = planLimits?.[limitKey] || 0;
          const delivered = getDelivered(key, limitKey);
          const hasLimit = total > 0;
          const progress = hasLimit ? ((total - remaining) / total) * 100 : 0;

          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded ${bgColor}`}>
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                  <span className="font-medium">{label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {hasLimit ? (
                    <>
                      <Badge variant="outline" className="font-mono">
                        {remaining} restantes
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        de {total}
                      </span>
                    </>
                  ) : (
                    <Badge variant="secondary" className="font-mono">
                      {remaining} disponíveis
                    </Badge>
                  )}
                </div>
              </div>
              {/* Always show progress bar */}
              <Progress value={hasLimit ? progress : 0} className="h-2" />
              {hasLimit && delivered > 0 && (
                <p className="text-xs text-muted-foreground">
                  {delivered} {delivered === 1 ? 'conteúdo entregue' : 'conteúdos entregues'}
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

/**
 * Exibe entregas por influenciador individual
 */
interface InfluencerDeliveryBadgesProps {
  balance: ContentDeliveryBalance;
  planLimits?: PlanLimits | null;
}

export function InfluencerDeliveryBadges({
  balance,
  planLimits,
}: InfluencerDeliveryBadgesProps) {
  const items = [
    { key: 'static_post' as const, limitKey: 'static_posts' as const, label: 'Posts', icon: ImageIcon },
    { key: 'video' as const, limitKey: 'videos' as const, label: 'Vídeos', icon: Video },
  ];

  return (
    <div className="flex gap-2">
      {items.map(({ key, limitKey, label, icon: Icon }) => {
        const remaining = balance[key] || 0;
        const total = planLimits?.[limitKey] || 0;
        const hasLimit = total > 0;

        return (
          <Badge key={key} variant="secondary" className="gap-1">
            <Icon className="h-3 w-3" />
            {hasLimit ? `${remaining}/${total}` : remaining}
          </Badge>
        );
      })}
    </div>
  );
}
