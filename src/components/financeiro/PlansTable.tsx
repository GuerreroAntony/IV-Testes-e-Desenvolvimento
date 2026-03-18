import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLanguage } from "@/contexts/LanguageContext";
import { Check, TrendingUp, Sparkles, Zap, Calculator, RotateCcw, Pencil, Save, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSubscriptionPlans, useUpdateSubscriptionPlan, type SubscriptionPlan } from "@/hooks/useSubscriptionPlans";

// Unit costs in BRL
const COST_STATIC_POST = 0.15;
const COST_REEL = 6.50;

interface EditablePlan {
  id: string;
  name: string;
  icon: React.ReactNode;
  staticPosts: number;
  reels: number;
  marginPercent: number;
  features: string[];
  recommended?: boolean;
}

interface CalculatedPlan extends EditablePlan {
  aiCost: number;
  margin: number;
  suggestedPrice: number;
  totalContent: number;
}

// UI representation of a practiced plan
interface PracticedPlan {
  id: string;
  name: string;
  price: number;
  staticPosts: number;
  reels: number;
}

const defaultSimulationPlans: Omit<EditablePlan, 'icon' | 'features'>[] = [
  { id: "basic", name: "Starter", staticPosts: 12, reels: 8, marginPercent: 100, recommended: false },
  { id: "intermediate", name: "Growth", staticPosts: 14, reels: 16, marginPercent: 100, recommended: true },
  { id: "advanced", name: "Pro", staticPosts: 16, reels: 24, marginPercent: 100, recommended: false },
];

// Map DB plan to UI plan
function mapDbPlanToUiPlan(dbPlan: SubscriptionPlan): PracticedPlan {
  return {
    id: dbPlan.id,
    name: dbPlan.name,
    price: Math.round(dbPlan.price_cents / 100),
    staticPosts: dbPlan.static_posts_per_month ?? 12,
    reels: dbPlan.reels_per_month ?? 8,
  };
}

export function PlansTable() {
  const { t } = useLanguage();
  
  // Fetch plans from database
  const { data: dbPlans, isLoading: isLoadingPlans } = useSubscriptionPlans();
  const updatePlanMutation = useUpdateSubscriptionPlan();
  
  // Simulation state (calculator) - for exploring pricing scenarios
  const [simulationPlans, setSimulationPlans] = useState(defaultSimulationPlans);
  const [globalMargin, setGlobalMargin] = useState<number | null>(null);

  // Practiced prices state - synced from database
  const [practicedPlans, setPracticedPlans] = useState<PracticedPlan[]>([]);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<PracticedPlan | null>(null);

  // Sync practiced plans from database
  useEffect(() => {
    if (dbPlans && dbPlans.length > 0) {
      setPracticedPlans(dbPlans.map(mapDbPlanToUiPlan));
    }
  }, [dbPlans]);

  const updateSimulationPlan = (id: string, field: keyof Omit<EditablePlan, 'id' | 'name' | 'icon' | 'features' | 'recommended'>, value: number) => {
    setSimulationPlans(prev => prev.map(plan => 
      plan.id === id ? { ...plan, [field]: value } : plan
    ));
  };

  const resetSimulationToDefaults = () => {
    setSimulationPlans(defaultSimulationPlans);
    setGlobalMargin(null);
  };

  const startEditing = (plan: PracticedPlan) => {
    setEditingPlanId(plan.id);
    setEditFormData({ ...plan });
  };

  const cancelEditing = () => {
    setEditingPlanId(null);
    setEditFormData(null);
  };

  const saveEditing = async () => {
    if (editFormData) {
      // Save to database
      await updatePlanMutation.mutateAsync({
        id: editFormData.id,
        name: editFormData.name,
        price_cents: editFormData.price * 100,
        static_posts_per_month: editFormData.staticPosts,
        reels_per_month: editFormData.reels,
        description: `${editFormData.staticPosts} posts estáticos + ${editFormData.reels} reels por mês`,
      });
    }
    setEditingPlanId(null);
    setEditFormData(null);
  };

  // Calculate derived values for simulation plans
  const calculatedSimulationPlans: CalculatedPlan[] = useMemo(() => {
    const icons: Record<string, React.ReactNode> = {
      basic: <Zap className="h-5 w-5 text-blue-500" />,
      intermediate: <TrendingUp className="h-5 w-5 text-purple-500" />,
      advanced: <Sparkles className="h-5 w-5 text-pink-500" />,
    };

    const features: Record<string, string[]> = {
      basic: [
        t("financeiro.plan_feature_basic_support"),
        t("financeiro.plan_feature_auto_scheduling"),
        t("financeiro.plan_feature_basic_analytics"),
      ],
      intermediate: [
        t("financeiro.plan_feature_priority_support"),
        t("financeiro.plan_feature_advanced_scheduling"),
        t("financeiro.plan_feature_full_analytics"),
        t("financeiro.plan_feature_custom_voice"),
      ],
      advanced: [
        t("financeiro.plan_feature_dedicated_support"),
        t("financeiro.plan_feature_premium_scheduling"),
        t("financeiro.plan_feature_advanced_analytics"),
        t("financeiro.plan_feature_custom_voice"),
        t("financeiro.plan_feature_priority_generation"),
      ],
    };

    return simulationPlans.map(plan => {
      const aiCost = (plan.staticPosts * COST_STATIC_POST) + (plan.reels * COST_REEL);
      const effectiveMargin = globalMargin !== null ? globalMargin : plan.marginPercent;
      const margin = aiCost * (effectiveMargin / 100);
      const suggestedPrice = Math.ceil((aiCost + margin) / 10) * 10;
      const totalContent = plan.staticPosts + plan.reels;

      return {
        ...plan,
        icon: icons[plan.id],
        features: features[plan.id],
        aiCost,
        margin,
        marginPercent: effectiveMargin,
        suggestedPrice,
        totalContent,
      };
    });
  }, [simulationPlans, globalMargin, t]);

  // Get icons and features for practiced plans display
  const getPlanIcon = (id: string) => {
    const icons: Record<string, React.ReactNode> = {
      basic: <Zap className="h-5 w-5 text-blue-500" />,
      intermediate: <TrendingUp className="h-5 w-5 text-purple-500" />,
      advanced: <Sparkles className="h-5 w-5 text-pink-500" />,
    };
    return icons[id];
  };

  const getPlanFeatures = (id: string) => {
    const features: Record<string, string[]> = {
      basic: [
        t("financeiro.plan_feature_basic_support"),
        t("financeiro.plan_feature_auto_scheduling"),
        t("financeiro.plan_feature_basic_analytics"),
      ],
      intermediate: [
        t("financeiro.plan_feature_priority_support"),
        t("financeiro.plan_feature_advanced_scheduling"),
        t("financeiro.plan_feature_full_analytics"),
        t("financeiro.plan_feature_custom_voice"),
      ],
      advanced: [
        t("financeiro.plan_feature_dedicated_support"),
        t("financeiro.plan_feature_premium_scheduling"),
        t("financeiro.plan_feature_advanced_analytics"),
        t("financeiro.plan_feature_custom_voice"),
        t("financeiro.plan_feature_priority_generation"),
      ],
    };
    return features[id] || [];
  };

  // Cost breakdown data
  const costBreakdown = [
    { item: t("financeiro.cost_static_post"), cost: `R$ ${COST_STATIC_POST.toFixed(2).replace('.', ',')}`, note: t("financeiro.cost_static_note") },
    { item: t("financeiro.cost_reel_10s"), cost: `R$ ${COST_REEL.toFixed(2).replace('.', ',')}`, note: t("financeiro.cost_reel_note") },
  ];

  if (isLoadingPlans) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Practiced Prices */}
      <Card>
        <CardHeader>
          <CardTitle>{t("financeiro.current_prices")}</CardTitle>
          <CardDescription>
            {t("financeiro.current_prices_desc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {practicedPlans.map((plan) => {
              const isEditing = editingPlanId === plan.id;
              const isRecommended = plan.id === "intermediate";
              const isSaving = updatePlanMutation.isPending && editFormData?.id === plan.id;
              
              return (
                <Card key={plan.id} className={isRecommended ? "border-primary ring-1 ring-primary" : ""}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getPlanIcon(plan.id)}
                        <CardTitle className="text-lg">{plan.name}</CardTitle>
                      </div>
                      <div className="flex items-center gap-1">
                        {isRecommended && (
                          <Badge className="mr-1">{t("financeiro.popular")}</Badge>
                        )}
                        {isEditing ? (
                          <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={saveEditing} disabled={isSaving}>
                              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-green-600" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={cancelEditing} disabled={isSaving}>
                              <X className="h-4 w-4 text-red-600" />
                            </Button>
                          </>
                        ) : (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEditing(plan)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2">
                      {isEditing && editFormData ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xl">R$</span>
                          <Input
                            type="number"
                            value={editFormData.price}
                            onChange={(e) => setEditFormData({ ...editFormData, price: Number(e.target.value) })}
                            className="w-24 h-10 text-2xl font-bold"
                            min={0}
                          />
                        </div>
                      ) : (
                        <>
                          <span className="text-3xl font-bold">R$ {plan.price}</span>
                          <span className="text-muted-foreground">/mês</span>
                        </>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      <li className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-green-500" />
                        {isEditing && editFormData ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              value={editFormData.staticPosts}
                              onChange={(e) => setEditFormData({ ...editFormData, staticPosts: Number(e.target.value) })}
                              className="w-14 h-6 text-sm"
                              min={0}
                            />
                            <span>{t("financeiro.static_posts_month")}</span>
                          </div>
                        ) : (
                          <span>{plan.staticPosts} {t("financeiro.static_posts_month")}</span>
                        )}
                      </li>
                      <li className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-green-500" />
                        {isEditing && editFormData ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              value={editFormData.reels}
                              onChange={(e) => setEditFormData({ ...editFormData, reels: Number(e.target.value) })}
                              className="w-14 h-6 text-sm"
                              min={0}
                            />
                            <span>{t("financeiro.reels_month")}</span>
                          </div>
                        ) : (
                          <span>{plan.reels} {t("financeiro.reels_month")}</span>
                        )}
                      </li>
                      {getPlanFeatures(plan.id).map((feature, idx) => (
                        <li key={idx} className="flex items-center gap-2 text-sm">
                          <Check className="h-4 w-4 text-green-500" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Interactive Plans Calculator (Simulation) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                {t("financeiro.plans_calculator")}
              </CardTitle>
              <CardDescription>
                {t("financeiro.plans_calculator_desc")}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={resetSimulationToDefaults}>
              <RotateCcw className="h-4 w-4 mr-2" />
              {t("financeiro.reset_defaults")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Global Margin Control */}
          <div className="p-4 bg-muted/50 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">
                {t("financeiro.global_margin")}
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={globalMargin ?? ""}
                  onChange={(e) => setGlobalMargin(e.target.value ? Number(e.target.value) : null)}
                  placeholder={t("financeiro.individual")}
                  className="w-24 h-8 text-right"
                  min={0}
                  max={500}
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
            {globalMargin !== null && (
              <Slider
                value={[globalMargin]}
                onValueChange={([value]) => setGlobalMargin(value)}
                min={0}
                max={300}
                step={5}
                className="w-full"
              />
            )}
            <p className="text-xs text-muted-foreground">
              {globalMargin !== null 
                ? t("financeiro.global_margin_active")
                : t("financeiro.global_margin_inactive")
              }
            </p>
          </div>

          {/* Editable Simulation Table */}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">{t("financeiro.plan")}</TableHead>
                  <TableHead className="text-center w-[100px]">{t("financeiro.static_posts")}</TableHead>
                  <TableHead className="text-center w-[100px]">{t("financeiro.reels")}</TableHead>
                  <TableHead className="text-center w-[80px]">{t("financeiro.total")}</TableHead>
                  <TableHead className="text-right w-[100px]">{t("financeiro.ai_cost")}</TableHead>
                  <TableHead className="text-center w-[100px]">{t("financeiro.margin_percent")}</TableHead>
                  <TableHead className="text-right w-[100px]">{t("financeiro.margin")}</TableHead>
                  <TableHead className="text-right w-[120px]">{t("financeiro.suggested_price")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {calculatedSimulationPlans.map((plan) => (
                  <TableRow key={plan.id} className={plan.recommended ? "bg-primary/5" : ""}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {plan.icon}
                        <span>{plan.name}</span>
                        {plan.recommended && (
                          <Badge variant="default" className="text-xs">
                            {t("financeiro.recommended")}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        value={simulationPlans.find(p => p.id === plan.id)?.staticPosts ?? 0}
                        onChange={(e) => updateSimulationPlan(plan.id, 'staticPosts', Number(e.target.value))}
                        className="w-16 h-8 text-center mx-auto"
                        min={0}
                        max={100}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Input
                        type="number"
                        value={simulationPlans.find(p => p.id === plan.id)?.reels ?? 0}
                        onChange={(e) => updateSimulationPlan(plan.id, 'reels', Number(e.target.value))}
                        className="w-16 h-8 text-center mx-auto"
                        min={0}
                        max={100}
                      />
                    </TableCell>
                    <TableCell className="text-center font-medium text-muted-foreground">
                      {plan.totalContent}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      R$ {plan.aiCost.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-center">
                      {globalMargin === null ? (
                        <Input
                          type="number"
                          value={simulationPlans.find(p => p.id === plan.id)?.marginPercent ?? 100}
                          onChange={(e) => updateSimulationPlan(plan.id, 'marginPercent', Number(e.target.value))}
                          className="w-16 h-8 text-center mx-auto"
                          min={0}
                          max={500}
                        />
                      ) : (
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-200">
                          {globalMargin}%
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right text-green-600 font-medium">
                      R$ {plan.margin.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className="text-base font-bold bg-primary">
                        R$ {plan.suggestedPrice}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Simulation Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
            {calculatedSimulationPlans.map((plan) => (
              <div key={plan.id} className="p-4 rounded-lg bg-muted/30 space-y-2">
                <div className="flex items-center gap-2">
                  {plan.icon}
                  <span className="font-medium">{plan.name}</span>
                  <Badge variant="outline" className="text-xs">{t("financeiro.simulation")}</Badge>
                </div>
                <div className="text-2xl font-bold text-primary">
                  R$ {plan.suggestedPrice}<span className="text-sm font-normal text-muted-foreground">/mês</span>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div>{plan.staticPosts} posts + {plan.reels} reels = {plan.totalContent} conteúdos</div>
                  <div>Custo: R$ {plan.aiCost.toFixed(2)} | Lucro: R$ {plan.margin.toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Cost Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>{t("financeiro.cost_breakdown")}</CardTitle>
          <CardDescription>
            {t("financeiro.cost_breakdown_desc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("financeiro.content_type")}</TableHead>
                <TableHead className="text-right">{t("financeiro.unit_cost")}</TableHead>
                <TableHead>{t("financeiro.notes")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {costBreakdown.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="font-medium">{item.item}</TableCell>
                  <TableCell className="text-right font-mono">{item.cost}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{item.note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-6 p-4 bg-amber-500/10 rounded-lg border border-amber-200">
            <h4 className="font-medium text-amber-800 mb-2">
              ⚠️ {t("financeiro.heygen_limit_title")}
            </h4>
            <p className="text-sm text-amber-700">
              {t("financeiro.heygen_limit_desc")}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
