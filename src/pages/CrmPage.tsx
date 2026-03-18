import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";
import { Handshake } from "lucide-react";

export default function CrmPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Handshake className="h-6 w-6" />
            CRM — Pipeline Comercial
          </h1>
          <p className="text-muted-foreground">
            Gerencie leads, orçamentos e conversões para clientes B2B
          </p>
        </div>
        <CrmKanbanBoard />
      </div>
    </DashboardLayout>
  );
}
