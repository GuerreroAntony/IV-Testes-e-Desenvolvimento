import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useSystemCosts, formatUsd } from "@/hooks/useSystemCosts";
import { useLanguage } from "@/contexts/LanguageContext";
import { DollarSign, Cpu, Server, Activity, CircleCheck, AlertTriangle, XCircle, CircleDashed } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const statusConfig = {
  healthy: { icon: CircleCheck, color: "text-green-400", bg: "bg-green-500/10", badge: "default" as const, label: "OK" },
  warning: { icon: AlertTriangle, color: "text-yellow-400", bg: "bg-yellow-500/10", badge: "secondary" as const, label: "Atenção" },
  critical: { icon: XCircle, color: "text-red-400", bg: "bg-red-500/10", badge: "destructive" as const, label: "Crítico" },
  unavailable: { icon: CircleDashed, color: "text-gray-400", bg: "bg-gray-500/10", badge: "outline" as const, label: "Indisponível" },
};

const barColors = ["#8b5cf6", "#3b82f6", "#06b6d4", "#f59e0b", "#10b981", "#ec4899"];

export function SystemCostsPanel() {
  const { data, isLoading } = useSystemCosts();
  const { t } = useLanguage();

  const chartData = data?.services
    .filter((s) => s.estimatedCostUsd > 0)
    .map((s) => ({ name: s.name, cost: s.estimatedCostUsd }))
    .sort((a, b) => b.cost - a.cost) || [];

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Estimated Cost */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.costs_total")}
            </CardTitle>
            <div className="p-2 rounded-full bg-purple-500/10">
              <DollarSign className="h-4 w-4 text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatUsd(data?.totalEstimatedCostUsd || 0)}
                </div>
                <p className="text-xs text-muted-foreground">{t("financeiro.costs_per_month")}</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* AI APIs Cost */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.costs_apis")}
            </CardTitle>
            <div className="p-2 rounded-full bg-blue-500/10">
              <Cpu className="h-4 w-4 text-blue-400" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatUsd(data?.totalApiCostUsd || 0)}
                </div>
                <p className="text-xs text-muted-foreground">{t("financeiro.costs_ai_services")}</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Infrastructure Cost */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.costs_infra")}
            </CardTitle>
            <div className="p-2 rounded-full bg-cyan-500/10">
              <Server className="h-4 w-4 text-cyan-400" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatUsd(data?.totalInfraCostUsd || 0)}
                </div>
                <p className="text-xs text-muted-foreground">{t("financeiro.costs_infra_services")}</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Services Status */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.costs_status")}
            </CardTitle>
            <div className="p-2 rounded-full bg-green-500/10">
              <Activity className="h-4 w-4 text-green-400" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {data?.services.filter((s) => s.status === "healthy").length || 0}/{data?.services.length || 0}
                </div>
                <p className="text-xs text-muted-foreground">{t("financeiro.costs_services_ok")}</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Services Table */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">{t("financeiro.costs_by_service")}</CardTitle>
            <CardDescription>{t("financeiro.costs_by_service_desc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {data?.services.map((service) => {
                  const config = statusConfig[service.status];
                  const StatusIcon = config.icon;
                  const usagePercent = service.limit > 0 ? Math.round((service.usage / service.limit) * 100) : 0;

                  return (
                    <div key={service.name} className="flex items-center gap-4 p-3 rounded-lg border border-border/50">
                      <div className={`p-2 rounded-full ${config.bg}`}>
                        <StatusIcon className={`h-4 w-4 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{service.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {service.tier}
                            </Badge>
                          </div>
                          <span className="text-sm font-semibold">
                            {formatUsd(service.estimatedCostUsd)}
                          </span>
                        </div>
                        {service.limit > 0 ? (
                          <div className="space-y-1">
                            <Progress value={usagePercent} className="h-1.5" />
                            <p className="text-xs text-muted-foreground">
                              {service.usage.toLocaleString()} / {service.limit.toLocaleString()} {service.unit}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            {service.usage > 0
                              ? `${service.usage.toLocaleString()} ${service.unit}`
                              : service.category === "infrastructure"
                                ? t("financeiro.costs_fixed_monthly")
                                : t("financeiro.costs_free_tier")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cost Distribution Chart */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">{t("financeiro.costs_distribution")}</CardTitle>
            <CardDescription>{t("financeiro.costs_distribution_desc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `$${v}`}
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={12}
                    width={100}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatUsd(value), "Custo"]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Bar dataKey="cost" radius={[0, 4, 4, 0]}>
                    {chartData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={barColors[index % barColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                {t("financeiro.no_data")}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
