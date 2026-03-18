import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useUserMetrics, useInfluencerStats } from "@/hooks/useFinancialMetrics";
import { useLanguage } from "@/contexts/LanguageContext";
import { Users, UserCheck, UserX, Moon, Sparkles } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

export function UserMetricsPanel() {
  const { t } = useLanguage();
  const { data: users, isLoading: usersLoading } = useUserMetrics();
  const { data: influencerStats, isLoading: influencerLoading } = useInfluencerStats();

  const isLoading = usersLoading || influencerLoading;

  const userPieData = users ? [
    { name: t("financeiro.active"), value: users.activeUsers, color: "#22c55e" },
    { name: t("financeiro.inactive"), value: users.inactiveUsers, color: "#ef4444" },
    { name: t("financeiro.dormant"), value: users.dormantUsers, color: "#f59e0b" },
  ].filter(d => d.value > 0) : [];

  const planPieData = influencerStats ? [
    { name: "Starter", value: influencerStats.byPlan.basic, color: "#3b82f6" },
    { name: "Growth", value: influencerStats.byPlan.intermediate, color: "#8b5cf6" },
    { name: "Pro", value: influencerStats.byPlan.advanced, color: "#ec4899" },
  ].filter(d => d.value > 0) : [];

  const userCards = [
    {
      title: t("financeiro.total_users"),
      value: users?.totalUsers || 0,
      icon: Users,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: t("financeiro.active_users"),
      value: users?.activeUsers || 0,
      icon: UserCheck,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
      badge: t("financeiro.paying"),
    },
    {
      title: t("financeiro.inactive_users"),
      value: users?.inactiveUsers || 0,
      icon: UserX,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
      badge: t("financeiro.never_paid"),
    },
    {
      title: t("financeiro.dormant_users"),
      value: users?.dormantUsers || 0,
      icon: Moon,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      badge: t("financeiro.no_payment_60d"),
    },
  ];

  return (
    <div className="space-y-6">
      {/* User Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {userCards.map((card, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div className={`p-2 rounded-full ${card.bgColor}`}>
                <card.icon className={`h-4 w-4 ${card.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div className="text-3xl font-bold">{card.value}</div>
                  {card.badge && (
                    <Badge variant="outline" className="mt-2 text-xs">
                      {card.badge}
                    </Badge>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Distribution Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {t("financeiro.user_distribution")}
            </CardTitle>
            <CardDescription>
              {t("financeiro.user_distribution_desc")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : userPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={userPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {userPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => [value, t("financeiro.users")]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                {t("financeiro.no_data")}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Influencer Plans Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              {t("financeiro.influencer_plans")}
            </CardTitle>
            <CardDescription>
              {t("financeiro.influencer_plans_desc")}
              {influencerStats && (
                <span className="ml-2 font-medium">
                  ({influencerStats.totalUserInfluencers} {t("financeiro.total")})
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : planPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={planPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {planPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => [value, t("financeiro.influencers")]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                {t("financeiro.no_influencers")}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
