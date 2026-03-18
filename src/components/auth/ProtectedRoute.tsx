import { Navigate, useLocation } from "react-router-dom";
import { Loader2, Eye } from "lucide-react";
import { useAuthGate } from "@/contexts/AuthGateContext";
import { useAdminRole } from "@/hooks/useAdminRole";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { createContext, useContext, useEffect, useRef } from "react";

/** Context to let child components know they're in read-only mode */
const ReadOnlyContext = createContext(false);
export const useIsReadOnly = () => useContext(ReadOnlyContext);

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, isGateEnabled } = useAuthGate();
  const { canSeeRoute, isReadOnly, isSales, salesDefaultRoute } = useAdminRole();
  const location = useLocation();
  const toastShown = useRef<string | null>(null);

  const currentPath = location.pathname;
  const basePath = getBaseRoute(currentPath);
  const allowed = canSeeRoute(basePath);
  const readOnly = isReadOnly(basePath);

  useEffect(() => {
    if (isSales && !allowed && !isLoading && isAuthenticated && toastShown.current !== currentPath) {
      toastShown.current = currentPath;
      toast.error("Sem permissão para acessar esta área.");
    }
  }, [isSales, allowed, isLoading, isAuthenticated, currentPath]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isGateEnabled) {
    return <ReadOnlyContext.Provider value={false}>{children}</ReadOnlyContext.Provider>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/influenceros" state={{ from: location.pathname }} replace />;
  }

  if (isSales && !allowed) {
    return <Navigate to={salesDefaultRoute} replace />;
  }

  return (
    <ReadOnlyContext.Provider value={readOnly}>
      {children}
    </ReadOnlyContext.Provider>
  );
}

function getBaseRoute(path: string): string {
  if (path.startsWith("/influencer/")) return "/dashboard";
  if (path.startsWith("/brand-clients/")) return "/brand-clients";
  if (path.startsWith("/crm/")) return "/crm";
  if (path.startsWith("/campaigns/")) return "/campaigns";
  if (path.startsWith("/users/")) return "/users";
  return path;
}
