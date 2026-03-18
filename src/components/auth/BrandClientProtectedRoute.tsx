import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";

interface BrandClientProtectedRouteProps {
  children: React.ReactNode;
}

export function BrandClientProtectedRoute({ children }: BrandClientProtectedRouteProps) {
  const { user, brandClient, isLoading } = useBrandClientAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return <Navigate to="/client/login" state={{ from: location.pathname }} replace />;
  }

  // Logged in but not a brand client
  if (!brandClient) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <h1 className="text-2xl font-bold mb-2">Acesso Negado</h1>
        <p className="text-muted-foreground text-center mb-4">
          Sua conta não está vinculada a nenhum cliente. Entre em contato com o suporte.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
