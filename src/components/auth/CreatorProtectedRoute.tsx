import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

interface CreatorProtectedRouteProps {
  children: React.ReactNode;
}

export function CreatorProtectedRoute({ children }: CreatorProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useCreatorAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirect to minhaconta login page with returnTo URL param
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/minhaconta?returnTo=${returnTo}`} replace />;
  }

  return <>{children}</>;
}
