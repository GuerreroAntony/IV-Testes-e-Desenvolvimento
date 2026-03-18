import { motion } from "framer-motion";
import { Maximize2 } from "lucide-react";
import type { FormatOption } from "./quickCreationFormats";
import { getAspectCss, getPreviewMaxWidth } from "./quickCreationFormats";

interface FormatPreviewPlaceholderProps {
  format: FormatOption | null;
}

export function FormatPreviewPlaceholder({ format }: FormatPreviewPlaceholderProps) {
  if (!format) {
    return (
      <div className="flex items-center justify-center h-48 rounded-xl border-2 border-dashed border-muted-foreground/20">
        <p className="text-sm text-muted-foreground">Selecione um formato para visualizar</p>
      </div>
    );
  }

  return (
    <motion.div
      key={format.id}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className="flex flex-col items-center gap-3"
    >
      <div
        className="relative rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 flex items-center justify-center w-full transition-all"
        style={{
          aspectRatio: getAspectCss(format.aspect),
          maxWidth: getPreviewMaxWidth(format.aspect),
        }}
      >
        <div className="text-center space-y-2 p-4">
          <Maximize2 className="h-8 w-8 text-primary/40 mx-auto" />
          <p className="text-sm font-medium text-primary/70">{format.label}</p>
          <p className="text-xs text-muted-foreground">{format.dimensions}</p>
          <p className="text-xs text-muted-foreground">Proporção {format.aspect}</p>
        </div>
      </div>
      {format.category === "impresso" && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 px-3 py-1.5 rounded-full"
        >
          🖨️ Material para impressão — exportar em alta resolução (300dpi)
        </motion.p>
      )}
    </motion.div>
  );
}
