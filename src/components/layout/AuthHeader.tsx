import { Shield, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthGate } from "@/contexts/AuthGateContext";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function AuthHeader() {
  const { isAuthenticated, isGateEnabled, logout } = useAuthGate();

  // Don't show anything if gate is disabled or not authenticated
  if (!isGateEnabled || !isAuthenticated) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className="gap-1 text-xs border-primary/30 text-primary">
            <Shield className="h-3 w-3" />
            Protected
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>Password protection is enabled</p>
        </TooltipContent>
      </Tooltip>
      <Button
        variant="ghost"
        size="sm"
        onClick={logout}
        className="gap-1 text-muted-foreground hover:text-foreground"
      >
        <LogOut className="h-3.5 w-3.5" />
        Logout
      </Button>
    </div>
  );
}