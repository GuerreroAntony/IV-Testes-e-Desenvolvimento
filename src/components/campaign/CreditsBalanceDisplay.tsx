import { Coins, FlaskConical, Plus, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCredits } from "@/lib/b2cCredits";
import { useCreditsBalance } from "@/hooks/useB2CCredits";
import { cn } from "@/lib/utils";

interface CreditsBalanceDisplayProps {
  showAddButton?: boolean;
  onAddClick?: () => void;
  variant?: "compact" | "full";
  className?: string;
  isSandboxMode?: boolean;
}

export function CreditsBalanceDisplay({
  showAddButton = false,
  onAddClick,
  variant = "compact",
  className,
  isSandboxMode = false,
}: CreditsBalanceDisplayProps) {
  const { data: credits, isLoading } = useCreditsBalance();

  if (isLoading) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <div className="h-6 w-20 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  const balance = credits?.balance ?? 0;
  const used = credits?.used ?? 0;

  if (variant === "compact") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={cn("flex items-center gap-2", className)}>
              {isSandboxMode && (
                <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs">
                  <FlaskConical className="h-3 w-3 mr-1" />
                  Sandbox
                </Badge>
              )}
              <Badge 
                variant="secondary" 
                className={cn(
                  "gap-1 font-mono",
                  balance < 10 && "bg-destructive/10 text-destructive border-destructive/30"
                )}
              >
                <Coins className="h-3 w-3" />
                {formatCredits(balance)}
              </Badge>
              {showAddButton && onAddClick && (
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onAddClick}>
                  <Plus className="h-3 w-3" />
                </Button>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Saldo de créditos B2C</p>
            <p className="text-xs text-muted-foreground">Usado: {formatCredits(used)}</p>
            {isSandboxMode && (
              <p className="text-xs text-amber-600">Modo Sandbox - dados simulados</p>
            )}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <div className={cn("p-4 rounded-lg border bg-card", className)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5 text-primary" />
          <span className="font-medium">Créditos B2C</span>
        </div>
        {isSandboxMode && (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
            <FlaskConical className="h-3 w-3 mr-1" />
            Sandbox
          </Badge>
        )}
      </div>

      <div className="flex items-baseline gap-1 mb-2">
        <span className="text-3xl font-bold font-mono">{formatCredits(balance)}</span>
        <span className="text-muted-foreground text-sm">disponíveis</span>
      </div>

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <TrendingDown className="h-4 w-4" />
        <span>{formatCredits(used)} utilizados</span>
      </div>

      {isSandboxMode && (
        <p className="mt-3 text-xs text-amber-600 bg-amber-500/10 p-2 rounded">
          Modo Sandbox ativo. Créditos são simulados para demonstração.
        </p>
      )}

      {showAddButton && onAddClick && (
        <Button className="w-full mt-3" variant="outline" onClick={onAddClick}>
          <Plus className="h-4 w-4 mr-2" />
          Adicionar Créditos
        </Button>
      )}
    </div>
  );
}
