import { Badge } from "@/components/ui/badge";

interface LanguageBadgeProps {
  language: string | null | undefined;
}

export const LanguageBadge = ({ language }: LanguageBadgeProps) => {
  const lang = language || "pt-BR";
  const label = lang === "pt-BR" ? "PT" : lang === "en-US" ? "EN" : lang.split("-")[0].toUpperCase();
  
  return (
    <Badge 
      variant="outline" 
      className="text-xs font-mono px-1.5 py-0.5"
    >
      {label}
    </Badge>
  );
};
