import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle } from "lucide-react";
import { useSystemAlerts } from "@/hooks/useSystemAlerts";
import { useNavigate } from "react-router-dom";

/**
 * Blocking modal that appears when there are critical unread system alerts.
 * Requires admin acknowledgment before continuing.
 */
export function SystemAlertModal() {
  const { unreadCritical, markAsRead, resolveAlert } = useSystemAlerts();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  // Find the first unread critical alert not yet dismissed in this session
  const activeAlert = unreadCritical.find((a) => !dismissed.has(a.id));

  if (!activeAlert) return null;

  const handleAcknowledge = () => {
    markAsRead.mutate(activeAlert.id);
    setDismissed((prev) => new Set(prev).add(activeAlert.id));
  };

  const handleGoToPublishing = () => {
    markAsRead.mutate(activeAlert.id);
    setDismissed((prev) => new Set(prev).add(activeAlert.id));
    navigate("/publishing");
  };

  const handleResolve = () => {
    resolveAlert.mutate(activeAlert.id);
    setDismissed((prev) => new Set(prev).add(activeAlert.id));
  };

  const metadata = activeAlert.metadata as Record<string, any> | null;

  return (
    <AlertDialog open>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            {activeAlert.title}
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3">
            <p className="whitespace-pre-line">{activeAlert.message}</p>
            <div className="flex gap-2 flex-wrap">
              <Badge variant="destructive">
                {metadata?.stuck_count ?? 0} travadas
              </Badge>
              <Badge variant="secondary">
                {metadata?.failed_count ?? 0} falharam
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Detectado em:{" "}
              {new Date(activeAlert.created_at).toLocaleString("pt-BR")}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel onClick={handleAcknowledge}>
            Ciente
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleGoToPublishing}
            className="bg-destructive hover:bg-destructive/90"
          >
            Ver publicações
          </AlertDialogAction>
          <AlertDialogAction onClick={handleResolve} className="bg-secondary text-secondary-foreground hover:bg-secondary/80">
            Resolver
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
