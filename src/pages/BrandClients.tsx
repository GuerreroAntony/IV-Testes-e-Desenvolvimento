import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Building2, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientListTab } from "@/components/brand-clients/ClientListTab";

export default function BrandClients() {
  const navigate = useNavigate();
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Building2 className="h-6 w-6" />
              Clientes B2B
            </h1>
            <p className="text-muted-foreground">
              Gerencie clientes, contratos, briefings e orçamentos
            </p>
          </div>
          <Button variant="outline" onClick={() => navigate("/crm")}>
            <Handshake className="h-4 w-4 mr-2" /> CRM
          </Button>
        </div>

        <ClientListTab onSelectClient={() => {}} />
      </div>
    </DashboardLayout>
  );
}
