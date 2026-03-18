import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import JSZip from "jszip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Download, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

const ALL_TABLES = [
  "access_control",
  "activity_logs",
  "admin_feature_flags",
  "admin_user_roles",
  "analytics_sync_queue",
  "angelica_daily_outbox",
  "angelica_system_identity",
  "auth_sessions",
  "b2c_credit_transactions",
  "brand_clients",
  "brand_credits_ledger",
  "brand_feature_flags",
  "brand_guides",
  "brand_plans",
  "brand_subscriptions",
  "brand_users",
  "brands",
  "campaign_asset_influencers",
  "campaign_assets",
  "campaign_influencers",
  "campaign_metrics",
  "campaign_wallet_transactions",
  "campaigns",
  "character_episode_memory",
  "character_generation_jobs",
  "character_profiles",
  "character_reference_assets",
  "character_scene_memory",
  "client_briefs",
  "client_contract_templates",
  "client_contracts",
  "client_quotes",
  "content_decision_rules",
  "content_generation_audits",
  "content_item_metrics",
  "content_items",
  "content_queue",
  "content_usage_events",
  "influencer_credits_ledger",
  "influencer_metrics",
  "influencer_subscriptions",
  "influencer_weekly_slots",
  "influencers",
  "instagram_connections",
  "personas",
  "profiles",
  "safety_rules",
  "shareboost_profiles",
  "simulated_metrics",
  "story_rules",
  "user_roles",
  "visual_identity_rules",
  "waitlist",
];

function arrayToCSV(data: Record<string, any>[]): string {
  if (!data.length) return "";
  const headers = Object.keys(data[0]);
  const rows = data.map(row =>
    headers.map(h => {
      const val = row[h];
      if (val === null || val === undefined) return "";
      const str = typeof val === "object" ? JSON.stringify(val) : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    }).join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export default function ExportAllData() {
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTable, setCurrentTable] = useState("");
  const [results, setResults] = useState<{ table: string; rows: number; error?: string }[]>([]);

  const exportAll = async () => {
    setExporting(true);
    setProgress(0);
    setResults([]);
    const zip = new JSZip();
    const exportResults: typeof results = [];

    for (let i = 0; i < ALL_TABLES.length; i++) {
      const table = ALL_TABLES[i];
      setCurrentTable(table);
      setProgress(Math.round(((i) / ALL_TABLES.length) * 100));

      try {
        // Fetch all rows (handle >1000 with pagination)
        let allRows: any[] = [];
        let from = 0;
        const pageSize = 1000;
        let hasMore = true;

        while (hasMore) {
          const { data, error } = await (supabase as any)
            .from(table)
            .select("*")
            .range(from, from + pageSize - 1);

          if (error) throw error;
          if (data && data.length > 0) {
            allRows = allRows.concat(data);
            from += pageSize;
            hasMore = data.length === pageSize;
          } else {
            hasMore = false;
          }
        }

        if (allRows.length > 0) {
          const csv = arrayToCSV(allRows);
          zip.file(`${table}.csv`, csv);
        }
        exportResults.push({ table, rows: allRows.length });
      } catch (err: any) {
        exportResults.push({ table, rows: 0, error: err.message || "Erro" });
      }
    }

    setProgress(100);
    setCurrentTable("");
    setResults(exportResults);

    try {
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `database_export_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("ZIP baixado com sucesso!");
    } catch {
      toast.error("Erro ao gerar o ZIP");
    }

    setExporting(false);
  };

  return (
    <div className="min-h-screen bg-background p-6 max-w-3xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Exportar Todas as Tabelas
          </CardTitle>
          <CardDescription>
            Exporta todas as {ALL_TABLES.length} tabelas do banco de dados como CSVs dentro de um arquivo ZIP.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={exportAll} disabled={exporting} size="lg" className="w-full">
            {exporting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Exportando... {currentTable}
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Exportar Tudo como ZIP
              </>
            )}
          </Button>

          {exporting && (
            <div className="space-y-1">
              <Progress value={progress} />
              <p className="text-xs text-muted-foreground text-center">{progress}% — {currentTable}</p>
            </div>
          )}

          {results.length > 0 && (
            <div className="border rounded-md max-h-[400px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="text-left p-2">Tabela</th>
                    <th className="text-right p-2">Linhas</th>
                    <th className="text-center p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map(r => (
                    <tr key={r.table} className="border-t">
                      <td className="p-2 font-mono text-xs">{r.table}</td>
                      <td className="p-2 text-right">{r.rows}</td>
                      <td className="p-2 text-center">
                        {r.error ? (
                          <span className="text-destructive flex items-center justify-center gap-1">
                            <AlertCircle className="h-3 w-3" /> {r.error}
                          </span>
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
