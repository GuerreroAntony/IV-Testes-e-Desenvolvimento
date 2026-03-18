import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  CreditCard, 
  Calendar, 
  Play, 
  Plus, 
  Settings2,
  CheckCircle2,
  AlertCircle,
  Loader2
} from "lucide-react";
import { toast } from "sonner";

interface InfluencerPlanManagerProps {
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url?: string | null;
    niche?: string | null;
    brand_client_id?: string | null;
  };
  brandClientId: string;
  onUpdate?: () => void;
}

interface BrandPlan {
  id: string;
  code: string;
  name: string;
  monthly_price_brl: number;
  included_static_posts: number;
  monthly_stories: number | null;
  included_videos: number;
  included_internal_campaign_assets: number;
  content_type: string | null;
}

interface InfluencerSubscription {
  id: string;
  plan_id: string;
  status: string;
  cycle_start: string;
  cycle_end: string;
  agreed_monthly_price: number | null;
  brand_plans: BrandPlan | null;
}

export function InfluencerPlanManager({ influencer, brandClientId, onUpdate }: InfluencerPlanManagerProps) {
  const queryClient = useQueryClient();
  const [showPlanDialog, setShowPlanDialog] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [priceOverride, setPriceOverride] = useState<string>("");
  const [showBonusDialog, setShowBonusDialog] = useState(false);
  const [bonusType, setBonusType] = useState<string>("static_post");
  const [bonusAmount, setBonusAmount] = useState<number>(1);

  // Fetch current subscription for this influencer
  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ["influencer-subscription-admin", influencer.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_subscriptions")
        .select(`
          *,
          brand_plans (*)
        `)
        .eq("influencer_id", influencer.id)
        .maybeSingle();

      if (error) throw error;
      return data as InfluencerSubscription | null;
    },
  });

  // Fetch current credit balances (per influencer for posts/stories/videos)
  const { data: creditBalances, isLoading: balancesLoading } = useQuery({
    queryKey: ["influencer-credits-admin", influencer.id, brandClientId],
    queryFn: async () => {
      const cycleKey = new Date().toISOString().substring(0, 7);
      
      // Get influencer-specific credits (posts, stories, videos)
      const { data: influencerCredits, error: infError } = await supabase
        .from("influencer_credits_ledger")
        .select("credit_type, delta")
        .eq("influencer_id", influencer.id)
        .eq("cycle_key", cycleKey);

      if (infError) throw infError;

      const balances: Record<string, number> = {
        static_post: 0,
        story: 0,
        video: 0,
        internal_asset: 0, // This comes from brand, not influencer
      };

      // Sum influencer credits (only posts, stories, videos)
      influencerCredits?.forEach((c) => {
        if (c.credit_type === 'static_post' || c.credit_type === 'story' || c.credit_type === 'video') {
          balances[c.credit_type] += c.delta;
        }
      });

      // Get internal_asset from CLIENT (brand_credits_ledger)
      // This is a CLIENT-LEVEL credit, shared among all influencers
      const { data: brandCredits } = await supabase
        .from("brand_credits_ledger")
        .select("delta")
        .eq("brand_client_id", brandClientId)
        .eq("cycle_key", cycleKey)
        .eq("credit_type", "internal_asset");

      if (brandCredits) {
        balances.internal_asset = brandCredits.reduce((sum, c) => sum + (c.delta || 0), 0);
      }

      return balances;
    },
  });

  // Fetch available plans
  const { data: plans } = useQuery({
    queryKey: ["brand-plans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_plans")
        .select("*")
        .eq("is_active", true)
        .order("display_order");

      if (error) throw error;
      return data as BrandPlan[];
    },
  });

  // Activate subscription mutation
  const activateMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("activate-influencer-subscription", {
        body: {
          influencer_id: influencer.id,
          plan_id: selectedPlanId,
          brand_client_id: brandClientId,
          agreed_monthly_price: priceOverride ? parseFloat(priceOverride) : undefined,
          is_manual_payment: true,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      toast.success("Plano ativado com sucesso!", {
        description: `${data.credits_granted?.length || 0} tipos de crédito concedidos`,
      });
      queryClient.invalidateQueries({ queryKey: ["influencer-subscription-admin"] });
      queryClient.invalidateQueries({ queryKey: ["influencer-credits-admin"] });
      setShowPlanDialog(false);
      onUpdate?.();
    },
    onError: (error: Error) => {
      toast.error("Erro ao ativar plano", { description: error.message });
    },
  });

  // Grant bonus mutation
  const bonusMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("grant-influencer-bonus", {
        body: {
          influencer_id: influencer.id,
          credit_type: bonusType,
          amount: bonusAmount,
          reason: `Bônus admin`,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Bônus concedido!`, {
        description: `+${data.amount_granted} ${bonusType}`,
      });
      queryClient.invalidateQueries({ queryKey: ["influencer-credits-admin"] });
      setShowBonusDialog(false);
      onUpdate?.();
    },
    onError: (error: Error) => {
      toast.error("Erro ao conceder bônus", { description: error.message });
    },
  });

  // Generate today's delivery mutation
  const deliveryMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("process-scheduled-delivery", {
        body: {
          influencer_id: influencer.id,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data.success) {
        toast.success("Entrega gerada!", {
          description: `Conteúdo ${data.content_type} criado`,
        });
      } else {
        toast.info("Nenhuma entrega pendente", {
          description: data.reason || "Sem slots para hoje",
        });
      }
      queryClient.invalidateQueries({ queryKey: ["influencer-credits-admin"] });
      onUpdate?.();
    },
    onError: (error: Error) => {
      toast.error("Erro ao gerar entrega", { description: error.message });
    },
  });

  const daysRemaining = subscription?.cycle_end
    ? Math.max(0, Math.ceil((new Date(subscription.cycle_end).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const isLoading = subLoading || balancesLoading;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  const creditTypeLabels: Record<string, string> = {
    static_post: "Posts",
    story: "Stories",
    video: "Vídeos",
    internal_asset: "Campanhas",
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          {/* Influencer Info */}
          <InfluencerAvatar
            photoUrl={influencer.profile_photo_url}
            name={influencer.name}
            size="lg"
          />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-medium truncate">{influencer.name}</h3>
              {influencer.niche && <NicheBadge niche={influencer.niche} />}
            </div>
            <p className="text-sm text-muted-foreground">@{influencer.handle}</p>

            {/* Subscription Status */}
            {subscription ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge 
                    variant={subscription.status === 'active' ? 'default' : 'secondary'}
                    className="gap-1"
                  >
                    {subscription.status === 'active' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertCircle className="h-3 w-3" />
                    )}
                    {subscription.status === 'active' ? 'Ativo' : subscription.status}
                  </Badge>
                  <span className="text-sm font-medium">
                    {subscription.brand_plans?.name}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    • R$ {(subscription.agreed_monthly_price || subscription.brand_plans?.monthly_price_brl || 0).toFixed(0)}/mês
                  </span>
                  <span className="text-sm text-muted-foreground">
                    • {daysRemaining} dias restantes
                  </span>
                </div>

                {/* Credit Balances */}
                <div className="flex flex-wrap gap-2">
                  {Object.entries(creditBalances || {}).map(([type, balance]) => (
                    balance > 0 || type === 'static_post' ? (
                      <Badge key={type} variant="outline" className="font-mono">
                        {creditTypeLabels[type] || type}: {balance}
                      </Badge>
                    ) : null
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <Badge variant="secondary" className="gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Sem plano ativo
                </Badge>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {/* Assign/Update Plan */}
            <Dialog open={showPlanDialog} onOpenChange={setShowPlanDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Settings2 className="h-4 w-4 mr-1" />
                  {subscription ? "Alterar Plano" : "Atribuir Plano"}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {subscription ? "Alterar Plano" : "Atribuir Plano"}
                  </DialogTitle>
                  <DialogDescription>
                    Selecione o plano para {influencer.name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Plano *</Label>
                    <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um plano" />
                      </SelectTrigger>
                      <SelectContent>
                        {plans?.map((plan) => (
                          <SelectItem key={plan.id} value={plan.id}>
                            {plan.name} - R$ {plan.monthly_price_brl.toFixed(0)}/mês
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Override de Preço (opcional)</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 299"
                      value={priceOverride}
                      onChange={(e) => setPriceOverride(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Deixe em branco para usar o preço padrão do plano
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowPlanDialog(false)}>
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => activateMutation.mutate()}
                    disabled={!selectedPlanId || activateMutation.isPending}
                  >
                    {activateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {subscription ? "Atualizar" : "Ativar Plano"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Grant Bonus */}
            {subscription && (
              <Dialog open={showBonusDialog} onOpenChange={setShowBonusDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Bônus
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Conceder Bônus</DialogTitle>
                    <DialogDescription>
                      Adicione créditos extras para {influencer.name}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Tipo de Conteúdo</Label>
                      <Select value={bonusType} onValueChange={setBonusType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="static_post">Posts</SelectItem>
                          <SelectItem value="story">Stories</SelectItem>
                          <SelectItem value="video">Vídeos</SelectItem>
                          <SelectItem value="internal_asset">Campanhas Internas</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Quantidade</Label>
                      <Input
                        type="number"
                        min={1}
                        value={bonusAmount}
                        onChange={(e) => setBonusAmount(parseInt(e.target.value) || 1)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setShowBonusDialog(false)}>
                      Cancelar
                    </Button>
                    <Button
                      onClick={() => bonusMutation.mutate()}
                      disabled={bonusMutation.isPending}
                    >
                      {bonusMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Conceder
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}

            {/* Generate Delivery */}
            {subscription?.status === 'active' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => deliveryMutation.mutate()}
                disabled={deliveryMutation.isPending}
              >
                {deliveryMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-1" />
                )}
                Gerar Entrega
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
