import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailyRevenue, useRevenueMetrics, formatCentsToBRL } from "@/hooks/useFinancialMetrics";
import { useLanguage } from "@/contexts/LanguageContext";
import { TrendingUp, Wallet, Target } from "lucide-react";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend
} from "recharts";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export function RevenueChart() {
  const { t } = useLanguage();
  const { data: dailyRevenue, isLoading: dailyLoading } = useDailyRevenue(30);
  const { data: revenueMetrics, isLoading: metricsLoading } = useRevenueMetrics();

  const isLoading = dailyLoading || metricsLoading;

  const formatXAxis = (dateStr: string) => {
    return format(parseISO(dateStr), "dd/MM", { locale: ptBR });
  };

  const formatTooltipLabel = (dateStr: string) => {
    return format(parseISO(dateStr), "dd 'de' MMMM", { locale: ptBR });
  };

  const revenueBreakdown = revenueMetrics ? [
    {
      name: t("financeiro.subscriptions"),
      value: revenueMetrics.subscriptionRevenue / 100,
      fill: "#22c55e",
    },
    {
      name: t("financeiro.campaigns"),
      value: revenueMetrics.campaignRevenue / 100,
      fill: "#3b82f6",
    },
  ] : [];

  return (
    <div className="space-y-6">
      {/* Revenue Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.total_accumulated")}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <div className="text-2xl font-bold">
                {formatCentsToBRL(revenueMetrics?.totalRevenue || 0)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.from_subscriptions")}
            </CardTitle>
            <Wallet className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatCentsToBRL(revenueMetrics?.subscriptionRevenue || 0)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {revenueMetrics && revenueMetrics.totalRevenue > 0
                    ? `${((revenueMetrics.subscriptionRevenue / revenueMetrics.totalRevenue) * 100).toFixed(1)}% ${t("financeiro.of_total")}`
                    : "0%"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("financeiro.from_campaigns")}
            </CardTitle>
            <Target className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {formatCentsToBRL(revenueMetrics?.campaignRevenue || 0)}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {revenueMetrics && revenueMetrics.totalRevenue > 0
                    ? `${((revenueMetrics.campaignRevenue / revenueMetrics.totalRevenue) * 100).toFixed(1)}% ${t("financeiro.of_total")}`
                    : "0%"}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Revenue Over Time Chart */}
      <Card>
        <CardHeader>
          <CardTitle>{t("financeiro.revenue_over_time")}</CardTitle>
          <CardDescription>
            {t("financeiro.last_30_days")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-80 w-full" />
          ) : dailyRevenue && dailyRevenue.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={dailyRevenue}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatXAxis}
                  className="text-xs"
                />
                <YAxis 
                  tickFormatter={(value) => `R$ ${value}`}
                  className="text-xs"
                />
                <Tooltip 
                  labelFormatter={formatTooltipLabel}
                  formatter={(value: number) => [`R$ ${value.toFixed(2)}`, ""]}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name={t("financeiro.total")}
                  stroke="#8b5cf6"
                  fillOpacity={1}
                  fill="url(#colorTotal)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-80 flex items-center justify-center text-muted-foreground">
              {t("financeiro.no_revenue_data")}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Revenue Breakdown Chart */}
      <Card>
        <CardHeader>
          <CardTitle>{t("financeiro.revenue_breakdown")}</CardTitle>
          <CardDescription>
            {t("financeiro.revenue_breakdown_desc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : dailyRevenue && dailyRevenue.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={dailyRevenue}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={formatXAxis}
                  className="text-xs"
                />
                <YAxis 
                  tickFormatter={(value) => `R$ ${value}`}
                  className="text-xs"
                />
                <Tooltip 
                  labelFormatter={formatTooltipLabel}
                  formatter={(value: number) => [`R$ ${value.toFixed(2)}`, ""]}
                />
                <Legend />
                <Bar 
                  dataKey="subscriptions" 
                  name={t("financeiro.subscriptions")}
                  fill="#22c55e" 
                  radius={[4, 4, 0, 0]}
                />
                <Bar 
                  dataKey="campaigns" 
                  name={t("financeiro.campaigns")}
                  fill="#3b82f6" 
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-muted-foreground">
              {t("financeiro.no_revenue_data")}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
