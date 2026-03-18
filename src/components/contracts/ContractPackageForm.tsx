import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, Image, Video, FileText, Building2, HardDrive, Package, Megaphone } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ContractPayload } from "@/hooks/useClientContracts";

interface BrandPlan {
  id: string;
  name: string;
  code: string;
  monthly_price_brl: number;
  included_static_posts: number;
  monthly_stories: number | null;
  included_videos: number;
  included_internal_campaign_assets: number;
  campaign_revenue_share_percent: number | null;
}

interface ContractPackageFormProps {
  initialPayload?: ContractPayload;
  subscriptionData?: {
    posts: number;
    stories: number;
    videos: number;
  };
  onChange: (payload: ContractPayload) => void;
}

const defaultPayload: ContractPayload = {
  plan_id: "",
  plan_name: "",
  influencers_qty: 1,
  has_digital_twin: false,
  posts_qty: 12,
  stories_qty: 8,
  videos_qty: 4,
  extra_internal_campaigns: 0,
  agency_module: false,
  image_bank: false,
  storage_limit_mb: 500,
  extras: "",
};

export function ContractPackageForm({ initialPayload, subscriptionData, onChange }: ContractPackageFormProps) {
  const [payload, setPayload] = useState<ContractPayload>(initialPayload || {
    ...defaultPayload,
    posts_qty: subscriptionData?.posts ?? defaultPayload.posts_qty,
    stories_qty: subscriptionData?.stories ?? defaultPayload.stories_qty,
    videos_qty: subscriptionData?.videos ?? defaultPayload.videos_qty,
  });

  // Fetch available plans
  const { data: plans } = useQuery({
    queryKey: ["brand-plans-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_plans")
        .select("id, name, code, monthly_price_brl, included_static_posts, monthly_stories, included_videos, included_internal_campaign_assets, campaign_revenue_share_percent")
        .eq("is_active", true)
        .order("display_order");
      if (error) throw error;
      return (data || []) as BrandPlan[];
    },
  });

  useEffect(() => {
    onChange(payload);
  }, [payload, onChange]);

  const update = <K extends keyof ContractPayload>(key: K, value: ContractPayload[K]) => {
    setPayload((prev) => ({ ...prev, [key]: value }));
  };

  const handlePlanSelect = (planId: string) => {
    const plan = plans?.find((p) => p.id === planId);
    if (!plan) return;

    setPayload((prev) => ({
      ...prev,
      plan_id: plan.id,
      plan_name: plan.name,
      posts_qty: plan.included_static_posts,
      stories_qty: plan.monthly_stories ?? 0,
      videos_qty: plan.included_videos,
    }));
  };

  const selectedPlan = plans?.find((p) => p.id === payload.plan_id);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Pacote Contratado
        </CardTitle>
        <CardDescription>
          Selecione um plano base e personalize os itens do contrato
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Plan Selector */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            Plano Base
          </Label>
          <Select value={payload.plan_id || ""} onValueChange={handlePlanSelect}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione um plano..." />
            </SelectTrigger>
            <SelectContent>
              {plans?.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  <span className="flex items-center gap-2">
                    {plan.name}
                    <Badge variant="outline" className="text-xs font-normal">
                      R$ {plan.monthly_price_brl.toFixed(2)}
                    </Badge>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedPlan && (
            <div className="flex flex-wrap gap-2 mt-2">
              <Badge variant="secondary" className="text-xs">
                {selectedPlan.included_static_posts} posts
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {selectedPlan.monthly_stories ?? 0} stories
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {selectedPlan.included_videos} vídeos
              </Badge>
              {selectedPlan.included_internal_campaign_assets > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {selectedPlan.included_internal_campaign_assets} artes internas
                </Badge>
              )}
              {selectedPlan.campaign_revenue_share_percent != null && (
                <Badge variant="secondary" className="text-xs">
                  Revenue share: {selectedPlan.campaign_revenue_share_percent}%
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Volume section */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              Influenciadores Virtuais
            </Label>
            <Input
              type="number"
              min={1}
              value={payload.influencers_qty}
              onChange={(e) => update("influencers_qty", parseInt(e.target.value) || 1)}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-muted-foreground" />
              Armazenamento (MB)
            </Label>
            <Input
              type="number"
              min={0}
              value={payload.storage_limit_mb}
              onChange={(e) => update("storage_limit_mb", parseInt(e.target.value) || 0)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Image className="h-4 w-4 text-muted-foreground" />
              Posts / mês
            </Label>
            <Input
              type="number"
              min={0}
              value={payload.posts_qty}
              onChange={(e) => update("posts_qty", parseInt(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Image className="h-4 w-4 text-muted-foreground" />
              Stories / mês
            </Label>
            <Input
              type="number"
              min={0}
              value={payload.stories_qty}
              onChange={(e) => update("stories_qty", parseInt(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Video className="h-4 w-4 text-muted-foreground" />
              Vídeos / mês
            </Label>
            <Input
              type="number"
              min={0}
              value={payload.videos_qty}
              onChange={(e) => update("videos_qty", parseInt(e.target.value) || 0)}
            />
          </div>
        </div>

        {/* Extra internal campaigns */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-muted-foreground" />
              Campanhas Internas extras
            </Label>
            <Input
              type="number"
              min={0}
              value={payload.extra_internal_campaigns}
              onChange={(e) => update("extra_internal_campaigns", parseInt(e.target.value) || 0)}
            />
            <p className="text-xs text-muted-foreground">
              Quantidade extra de artes de campanha interna além do incluso no plano
            </p>
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-4 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Módulo Agência
              </Label>
              <p className="text-xs text-muted-foreground">Acesso à gestão avançada de campanhas</p>
            </div>
            <Switch
              checked={payload.agency_module}
              onCheckedChange={(v) => update("agency_module", v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="flex items-center gap-2">
                <Image className="h-4 w-4" />
                Banco de Imagens
              </Label>
              <p className="text-xs text-muted-foreground">Acesso ao banco de assets criativos</p>
            </div>
            <Switch
              checked={payload.image_bank}
              onCheckedChange={(v) => update("image_bank", v)}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Gêmeo Digital</Label>
              <p className="text-xs text-muted-foreground">Placeholder para futuro — avatar digital do influencer</p>
            </div>
            <Switch
              checked={payload.has_digital_twin}
              onCheckedChange={(v) => update("has_digital_twin", v)}
            />
          </div>
        </div>

        {/* Extras */}
        <div className="space-y-2">
          <Label>Extras e Observações</Label>
          <Textarea
            value={payload.extras}
            onChange={(e) => update("extras", e.target.value)}
            placeholder="Observações adicionais que aparecerão no contrato..."
            rows={3}
          />
        </div>
      </CardContent>
    </Card>
  );
}
