import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  useRevenueMetrics, 
  useUserMetrics, 
  formatCentsToBRL 
} from "@/hooks/useFinancialMetrics";
import { 
  DollarSign, 
  TrendingUp, 
  Users, 
  CalendarDays,
  Wallet,
  Target
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export function FinancialOverview() {
  const { t } = useLanguage();
  const { data: revenue, isLoading: revenueLoading } = useRevenueMetrics();
  const { data: users, isLoading: usersLoading } = useUserMetrics();

  const isLoading = revenueLoading || usersLoading;

  const cards = [
    {
      title: t("financeiro.today_revenue"),
      value: revenue ? formatCentsToBRL(revenue.todayRevenue) : "-",
      icon: DollarSign,
      description: t("financeiro.today_revenue_desc"),
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: t("financeiro.month_revenue"),
      value: revenue ? formatCentsToBRL(revenue.monthRevenue) : "-",
      icon: CalendarDays,
      description: t("financeiro.month_revenue_desc"),
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: t("financeiro.total_revenue"),
      value: revenue ? formatCentsToBRL(revenue.totalRevenue) : "-",
      icon: TrendingUp,
      description: t("financeiro.total_revenue_desc"),
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
    },
    {
      title: t("financeiro.total_users"),
      value: users ? users.totalUsers.toString() : "-",
      icon: Users,
      description: `${users?.activeUsers || 0} ${t("financeiro.active")}`,
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
    {
      title: t("financeiro.subscription_revenue"),
      value: revenue ? formatCentsToBRL(revenue.subscriptionRevenue) : "-",
      icon: Wallet,
      description: t("financeiro.from_subscriptions"),
      color: "text-cyan-500",
      bgColor: "bg-cyan-500/10",
    },
    {
      title: t("financeiro.campaign_revenue"),
      value: revenue ? formatCentsToBRL(revenue.campaignRevenue) : "-",
      icon: Target,
      description: t("financeiro.from_campaigns"),
      color: "text-pink-500",
      bgColor: "bg-pink-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card, index) => (
        <Card key={index} className="relative overflow-hidden">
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
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  {card.description}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
