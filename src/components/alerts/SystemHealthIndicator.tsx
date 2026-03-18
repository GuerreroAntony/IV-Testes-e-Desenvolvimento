import { Circle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSystemAlerts } from "@/hooks/useSystemAlerts";

/**
 * Small green/red dot indicator for system health.
 * Shows in the admin header.
 */
export function SystemHealthIndicator() {
  const { hasActiveAlerts, hasCriticalUnread, alerts } = useSystemAlerts();

  const color = hasActiveAlerts
    ? "text-destructive"
    : "text-green-500";

  const label = hasActiveAlerts
    ? `${alerts.length} alerta(s) ativo(s)`
    : "Sistema operacional";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="relative inline-flex items-center cursor-default">
          <Circle
            className={`h-3 w-3 fill-current ${color} ${hasActiveAlerts ? 'animate-pulse' : ''}`}
          />
          {hasCriticalUnread && (
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-destructive animate-ping" />
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <p>{label}</p>
      </TooltipContent>
    </Tooltip>
  );
}
