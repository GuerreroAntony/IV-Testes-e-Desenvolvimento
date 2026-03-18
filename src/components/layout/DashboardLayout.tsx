import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { AuthHeader } from "./AuthHeader";
import { SystemHealthIndicator } from "@/components/alerts/SystemHealthIndicator";
import { SystemAlertModal } from "@/components/alerts/SystemAlertModal";
import { useSettings } from "@/hooks/useSettings";
import { FlaskConical, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { useIsReadOnly } from "@/components/auth/ProtectedRoute";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { data: settings } = useSettings();
  const isTestMode = settings && !settings.auto_generate_content;
  const isReadOnly = useIsReadOnly();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <main className="flex-1 flex flex-col min-h-screen">
          <header className="h-14 border-b border-border/50 flex items-center justify-between px-4 sticky top-0 bg-background/80 backdrop-blur-xl z-10">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="mr-2" />
              {isTestMode && (
                <Link to="/automation">
                  <Badge className="bg-amber-500/20 text-amber-600 border border-amber-500/30 hover:bg-amber-500/30 cursor-pointer gap-1.5 animate-pulse">
                    <FlaskConical className="h-3 w-3" />
                    MODO TESTE
                  </Badge>
                </Link>
              )}
              {isReadOnly && (
                <Badge variant="secondary" className="gap-1.5 text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <Eye className="h-3 w-3" />
                  Somente visualização
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <SystemHealthIndicator />
              <AuthHeader />
            </div>
          </header>
          <SystemAlertModal />
          <div className={`flex-1 p-6 overflow-auto ${isReadOnly ? 'read-only-content' : ''}`}>
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
