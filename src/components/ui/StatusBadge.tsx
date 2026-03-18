import { cn } from "@/lib/utils";

type StatusVariant = 'active' | 'paused' | 'draft' | 'scheduled' | 'published' | 'failed' | 'low' | 'medium' | 'high';

interface StatusBadgeProps {
  status: StatusVariant;
  className?: string;
}

const statusStyles: Record<StatusVariant, string> = {
  active: "bg-status-active/10 text-status-active border-status-active/20",
  paused: "bg-status-paused/10 text-status-paused border-status-paused/20",
  draft: "bg-status-draft/10 text-status-draft border-status-draft/20",
  scheduled: "bg-status-scheduled/10 text-status-scheduled border-status-scheduled/20",
  published: "bg-status-published/10 text-status-published border-status-published/20",
  failed: "bg-status-failed/10 text-status-failed border-status-failed/20",
  low: "bg-status-active/10 text-status-active border-status-active/20",
  medium: "bg-status-paused/10 text-status-paused border-status-paused/20",
  high: "bg-status-failed/10 text-status-failed border-status-failed/20",
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase() as StatusVariant;
  
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border capitalize",
        statusStyles[normalizedStatus] || statusStyles.draft,
        className
      )}
    >
      <span className={cn(
        "w-1.5 h-1.5 rounded-full mr-1.5",
        normalizedStatus === 'active' || normalizedStatus === 'published' || normalizedStatus === 'low' ? "bg-status-active" :
        normalizedStatus === 'paused' || normalizedStatus === 'scheduled' || normalizedStatus === 'medium' ? "bg-status-paused" :
        normalizedStatus === 'failed' || normalizedStatus === 'high' ? "bg-status-failed" :
        "bg-status-draft"
      )} />
      {status}
    </span>
  );
}
