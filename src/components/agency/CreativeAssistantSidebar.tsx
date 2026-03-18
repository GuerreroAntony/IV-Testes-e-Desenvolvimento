import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  AlertTriangle,
  Lightbulb,
  FileText,
  Sparkles,
  Ruler,
  Monitor,
  Printer,
} from "lucide-react";
import type { FormatOption } from "./quickCreationFormats";

interface CreativeAssistantSidebarProps {
  description: string;
  productOffer: string;
  objective: string;
  brandGuideActive: boolean;
  brandGuideRules?: string | null;
  selectedFormat?: FormatOption | null;
}

export function CreativeAssistantSidebar({
  description,
  productOffer,
  objective,
  brandGuideActive,
  brandGuideRules,
  selectedFormat,
}: CreativeAssistantSidebarProps) {
  const checklist = useMemo(() => {
    return [
      { label: "Descrição preenchida", done: description.trim().length > 10 },
      { label: "Objetivo definido", done: !!objective },
      { label: "Produto ou oferta", done: productOffer.trim().length > 0 },
      { label: "Brand Guide aplicado", done: brandGuideActive },
    ];
  }, [description, objective, productOffer, brandGuideActive]);

  const completedCount = checklist.filter((c) => c.done).length;

  const forbiddenAlerts = useMemo(() => {
    if (!brandGuideRules || !description) return [];
    const rules = brandGuideRules.toLowerCase();
    const alerts: string[] = [];
    const patterns = [
      { search: "não usar", type: "forbidden" },
      { search: "proibid", type: "forbidden" },
      { search: "evitar", type: "warning" },
    ];
    for (const pattern of patterns) {
      const idx = rules.indexOf(pattern.search);
      if (idx !== -1) {
        const context = rules.substring(idx, Math.min(idx + 100, rules.length));
        const words = context.split(/[,;.\n]/).slice(0, 3);
        words.forEach((w) => {
          const trimmed = w.trim();
          if (trimmed.length > 3 && trimmed.length < 50) {
            const descLower = description.toLowerCase();
            if (descLower.includes(trimmed.split(" ").pop() || "")) {
              alerts.push(trimmed);
            }
          }
        });
      }
    }
    return alerts.slice(0, 3);
  }, [brandGuideRules, description]);

  const ctaSuggestions = useMemo(() => {
    const suggestions: Record<string, string[]> = {
      social: ["Saiba mais no link da bio", "Comente o que achou! 💬", "Salve para depois 📌"],
      ads: ["Compre agora com desconto", "Garanta o seu hoje", "Aproveite por tempo limitado"],
      institucional: ["Conheça nossa história", "Faça parte dessa mudança", "Descubra mais"],
    };
    return suggestions[objective] || suggestions.social;
  }, [objective]);

  return (
    <div className="space-y-4 sticky top-8">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Assistente Criativo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Checklist */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Checklist ({completedCount}/{checklist.length})
            </p>
            {checklist.map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className={item.done ? "text-foreground" : "text-muted-foreground"}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          {/* Format-specific tips */}
          <AnimatePresence mode="wait">
            {selectedFormat && (
              <motion.div
                key={selectedFormat.id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2 overflow-hidden"
              >
                <div className="flex items-center gap-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Dicas: {selectedFormat.label}
                  </p>
                  {selectedFormat.category === "impresso" ? (
                    <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                  ) : (
                    <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </div>
                <div className="p-3 rounded-lg border bg-muted/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Ruler className="h-3.5 w-3.5 flex-shrink-0" />
                    <span>{selectedFormat.dimensions} • {selectedFormat.aspect}</span>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {selectedFormat.category === "impresso" ? "Impresso" : "Digital"}
                    </Badge>
                  </div>
                  {selectedFormat.tips.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <Lightbulb className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">{tip}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Brand Guide Alerts */}
          {forbiddenAlerts.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Alertas do Brand Guide
              </p>
              {forbiddenAlerts.map((alert, i) => (
                <div key={i} className="flex items-start gap-2 text-sm p-2 bg-destructive/10 rounded-lg">
                  <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                  <span className="text-destructive text-xs">{alert}</span>
                </div>
              ))}
            </div>
          )}

          {brandGuideActive && forbiddenAlerts.length === 0 && (
            <div className="flex items-center gap-2 text-sm p-2 bg-primary/5 rounded-lg">
              <FileText className="h-4 w-4 text-primary flex-shrink-0" />
              <span className="text-xs text-primary">Brand Guide ativo — sem alertas</span>
            </div>
          )}

          {/* CTA Suggestions */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Sugestões de CTA
            </p>
            {ctaSuggestions.map((cta, i) => (
              <button
                key={i}
                className="w-full text-left flex items-start gap-2 text-sm p-2 rounded-lg border hover:bg-muted/50 transition-colors"
                onClick={() => navigator.clipboard.writeText(cta)}
                title="Clique para copiar"
              >
                <Lightbulb className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-xs">{cta}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
