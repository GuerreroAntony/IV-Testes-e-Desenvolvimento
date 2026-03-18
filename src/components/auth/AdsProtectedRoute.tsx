import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

interface AdsProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Protected route for public wizard flows (/ads/campaign, /ads/create-influencer).
 * Redirects unauthenticated users to /ads/signup with returnTo parameter.
 * Does NOT redirect to admin login - uses the public auth flow.
 */
export function AdsProtectedRoute({ children }: AdsProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useCreatorAuth();
  const location = useLocation();

  // Show loading state while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If not authenticated, redirect to ads signup with returnTo
  if (!isAuthenticated) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/ads/signup?returnTo=${returnTo}`} replace />;
  }

  return <>{children}</>;
}
