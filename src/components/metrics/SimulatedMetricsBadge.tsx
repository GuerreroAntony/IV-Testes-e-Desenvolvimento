import React from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FlaskConical } from "lucide-react";
import { useShareboostConnectionDetails } from "@/hooks/useContentItemMetrics";

interface SimulatedMetricsBadgeProps {
  className?: string;
  influencerId?: string;  // admin-only: show detailed tooltip when provided
}

// forwardRef wrapper so TooltipTrigger asChild works correctly
const SimulatedBadgeInner = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>((props, ref) => (
  <span
    ref={ref}
    {...props}
    className={`inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground cursor-help ${props.className ?? ""}`}
  />
));
SimulatedBadgeInner.displayName = "SimulatedBadgeInner";

export const SimulatedMetricsBadge = ({ className, influencerId }: SimulatedMetricsBadgeProps) => {
  const { data: details } = useShareboostConnectionDetails(influencerId || null);

  const tooltipContent = influencerId && details
    ? details.reason || "Métricas simuladas para demonstração"
    : "Métricas simuladas para demonstração";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <SimulatedBadgeInner className={className}>
          <FlaskConical className="h-3 w-3" />
          Estimado
        </SimulatedBadgeInner>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px]">
        <p className="text-xs">{tooltipContent}</p>
        {influencerId && details?.lastSyncAt && (
          <p className="text-[10px] text-muted-foreground mt-0.5">
            Último sync: {new Date(details.lastSyncAt).toLocaleString("pt-BR")}
          </p>
        )}
        {influencerId && details?.traceId && (
          <p className="text-[10px] font-mono text-muted-foreground">
            traceId: {details.traceId}
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  );
};
