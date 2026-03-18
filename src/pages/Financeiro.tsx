import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FinancialOverview } from "@/components/financeiro/FinancialOverview";
import { UserMetricsPanel } from "@/components/financeiro/UserMetricsPanel";
import { PlansTable } from "@/components/financeiro/PlansTable";
import { RevenueChart } from "@/components/financeiro/RevenueChart";
import { SystemCostsPanel } from "@/components/financeiro/SystemCostsPanel";
import { useLanguage } from "@/contexts/LanguageContext";

export default function Financeiro() {
  const { t } = useLanguage();

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{t("financeiro.title")}</h1>
            <p className="text-muted-foreground">{t("financeiro.subtitle")}</p>
          </div>
        </div>

        {/* Financial Overview Cards */}
        <FinancialOverview />

        <Tabs defaultValue="users" className="space-y-4">
          <TabsList>
            <TabsTrigger value="users">{t("financeiro.tab_users")}</TabsTrigger>
            <TabsTrigger value="revenue">{t("financeiro.tab_revenue")}</TabsTrigger>
            <TabsTrigger value="plans">{t("financeiro.tab_plans")}</TabsTrigger>
            <TabsTrigger value="costs">{t("financeiro.tab_costs")}</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-4">
            <UserMetricsPanel />
          </TabsContent>

          <TabsContent value="revenue" className="space-y-4">
            <RevenueChart />
          </TabsContent>

          <TabsContent value="plans" className="space-y-4">
            <PlansTable />
          </TabsContent>

          <TabsContent value="costs" className="space-y-4">
            <SystemCostsPanel />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
