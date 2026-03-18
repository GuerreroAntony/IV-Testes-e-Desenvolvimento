import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditCard, Calendar, DollarSign, Users, Image, Video, Palette } from "lucide-react";
import type { BrandClientWithDetails } from "@/hooks/useBrandClients";

interface ClientSubscriptionSummaryProps {
  client: BrandClientWithDetails & {
    creditBalance?: { static_post: number; video: number; internal_asset: number };
  };
}

export function ClientSubscriptionSummary({ client }: ClientSubscriptionSummaryProps) {
  const sub = client.subscription;
  const plan = sub?.brand_plans;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Plano Atual
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!sub || !plan ? (
          <p className="text-sm text-muted-foreground">Nenhuma assinatura ativa.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-lg">{plan.name}</p>
                <p className="text-sm text-muted-foreground">{plan.code}</p>
              </div>
              <Badge variant="outline" className="text-primary border-primary">
                {sub.status === "active" ? "Ativo" : sub.status}
              </Badge>
            </div>

            {/* Override info */}
            <div className="grid gap-3 text-sm">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Valor Mensal:</span>
                <span className="font-medium">
                  R$ {(sub.agreed_monthly_price ?? plan.monthly_price_brl).toFixed(2)}
                  {sub.agreed_monthly_price && sub.agreed_monthly_price !== plan.monthly_price_brl && (
                    <span className="text-xs text-muted-foreground ml-1">
                      (tabela: R$ {plan.monthly_price_brl.toFixed(2)})
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Ciclo:</span>
                <span className="font-medium">{sub.cycle_start} → {sub.cycle_end}</span>
              </div>
              {sub.revenue_share_percent != null && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground ml-6">Revenue Share:</span>
                  <span className="font-medium">{sub.revenue_share_percent}%</span>
                </div>
              )}
              {(sub.extra_internal_assets ?? 0) > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground ml-6">Artes extras:</span>
                  <span className="font-medium">+{sub.extra_internal_assets}</span>
                </div>
              )}
              {sub.commercial_notes && (
                <div className="text-xs text-muted-foreground ml-6 italic">
                  {sub.commercial_notes}
                </div>
              )}
            </div>

            {/* Content limits from plan */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t">
              <div className="text-center p-2 rounded-lg bg-muted/50">
                <Image className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                <p className="text-lg font-bold">{plan.included_static_posts}</p>
                <p className="text-xs text-muted-foreground">Posts</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-muted/50">
                <Palette className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                <p className="text-lg font-bold">{plan.monthly_stories ?? 0}</p>
                <p className="text-xs text-muted-foreground">Stories</p>
              </div>
              <div className="text-center p-2 rounded-lg bg-muted/50">
                <Video className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                <p className="text-lg font-bold">{plan.included_videos}</p>
                <p className="text-xs text-muted-foreground">Vídeos</p>
              </div>
            </div>

            {/* Influencers linked */}
            {client.influencers && client.influencers.length > 0 && (
              <div className="flex items-center gap-2 pt-2 border-t">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {client.influencers.length} influenciador(es) vinculado(s)
                </span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
