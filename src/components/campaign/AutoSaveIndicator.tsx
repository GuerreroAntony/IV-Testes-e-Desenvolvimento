import { Check } from "lucide-react";
import { useEffect, useState } from "react";

interface AutoSaveIndicatorProps {
  lastSavedAt: number | null;
}

export function AutoSaveIndicator({ lastSavedAt }: AutoSaveIndicatorProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!lastSavedAt) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 2500);
    return () => clearTimeout(timer);
  }, [lastSavedAt]);

  if (!visible) return null;

  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground animate-in fade-in-0 slide-in-from-right-2 duration-300">
      <Check className="h-3 w-3 text-green-500" />
      Salvo automaticamente
    </span>
  );
}
