import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SystemStatusTab } from "@/components/diagnostics/SystemStatusTab";
import { TestRunnerTab } from "@/components/diagnostics/TestRunnerTab";
import { AuditLogsTab } from "@/components/diagnostics/AuditLogsTab";
import { SimMetricsDiagnosticsTab } from "@/components/diagnostics/SimMetricsDiagnosticsTab";
import { RunwayVideoDiagnosticsTab } from "@/components/diagnostics/RunwayVideoDiagnosticsTab";
import { ContentAuditTab } from "@/components/diagnostics/ContentAuditTab";
import { IdentityAuditTab } from "@/components/diagnostics/IdentityAuditTab";
import { AnalyticsSyncTab } from "@/components/diagnostics/AnalyticsSyncTab";
import { useLanguage } from "@/contexts/LanguageContext";

export default function Diagnostics() {
  const [activeTab, setActiveTab] = useState("status");
  const { t } = useLanguage();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("diagnostics.qa_center")}</h1>
          <p className="text-muted-foreground">
            {t("diagnostics.validate_modules")}
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-8 lg:w-[1040px]">
            <TabsTrigger value="status">{t("diagnostics.system_status")}</TabsTrigger>
            <TabsTrigger value="identity-audit">Identity</TabsTrigger>
            <TabsTrigger value="content-audit">Content</TabsTrigger>
            <TabsTrigger value="sim-metrics">Sim Metrics</TabsTrigger>
            <TabsTrigger value="analytics-sync">Analytics Sync</TabsTrigger>
            <TabsTrigger value="runway-video">Video</TabsTrigger>
            <TabsTrigger value="tests">{t("diagnostics.test_runner")}</TabsTrigger>
            <TabsTrigger value="logs">{t("diagnostics.logs_tab")}</TabsTrigger>
          </TabsList>

          <TabsContent value="status" className="space-y-4">
            <SystemStatusTab />
          </TabsContent>

          <TabsContent value="identity-audit" className="space-y-4">
            <IdentityAuditTab />
          </TabsContent>

          <TabsContent value="content-audit" className="space-y-4">
            <ContentAuditTab />
          </TabsContent>

          <TabsContent value="sim-metrics" className="space-y-4">
            <SimMetricsDiagnosticsTab />
          </TabsContent>

          <TabsContent value="analytics-sync" className="space-y-4">
            <AnalyticsSyncTab />
          </TabsContent>

          <TabsContent value="runway-video" className="space-y-4">
            <RunwayVideoDiagnosticsTab />
          </TabsContent>

          <TabsContent value="tests" className="space-y-4">
            <TestRunnerTab />
          </TabsContent>

          <TabsContent value="logs" className="space-y-4">
            <AuditLogsTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
