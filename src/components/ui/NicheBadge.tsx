import { cn } from "@/lib/utils";
import { NicheKey, getNicheByKey, getNicheLabel } from "@/lib/niches";
import { useLanguage } from "@/contexts/LanguageContext";

interface NicheBadgeProps {
  niche: NicheKey | string;
  className?: string;
  showLabel?: boolean;
}

// Dynamic style mapping based on niche key
const getNicheStyle = (niche: string): string => {
  const styleMap: Record<string, string> = {
    Food: "bg-niche-food/10 text-niche-food border-niche-food/20",
    Fitness: "bg-niche-fitness/10 text-niche-fitness border-niche-fitness/20",
    Parenthood: "bg-niche-parenthood/10 text-niche-parenthood border-niche-parenthood/20",
    Fashion: "bg-niche-fashion/10 text-niche-fashion border-niche-fashion/20",
    Lifestyle: "bg-niche-lifestyle/10 text-niche-lifestyle border-niche-lifestyle/20",
    Beauty: "bg-niche-beauty/10 text-niche-beauty border-niche-beauty/20",
    Travel: "bg-niche-travel/10 text-niche-travel border-niche-travel/20",
    Tech: "bg-niche-tech/10 text-niche-tech border-niche-tech/20",
    Education: "bg-niche-education/10 text-niche-education border-niche-education/20",
    Business: "bg-niche-business/10 text-niche-business border-niche-business/20",
    Finance: "bg-niche-finance/10 text-niche-finance border-niche-finance/20",
    Gaming: "bg-niche-gaming/10 text-niche-gaming border-niche-gaming/20",
    Humor: "bg-niche-humor/10 text-niche-humor border-niche-humor/20",
    Wellness: "bg-niche-wellness/10 text-niche-wellness border-niche-wellness/20",
    Pets: "bg-niche-pets/10 text-niche-pets border-niche-pets/20",
  };
  
  return styleMap[niche] || "bg-muted/10 text-muted-foreground border-muted/20";
};

export function NicheBadge({ niche, className, showLabel = true }: NicheBadgeProps) {
  const { language } = useLanguage();
  const nicheConfig = getNicheByKey(niche as NicheKey);
  const displayLabel = nicheConfig 
    ? getNicheLabel(niche as NicheKey, language as 'pt-BR' | 'en-US') 
    : niche;

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border",
        getNicheStyle(niche),
        className
      )}
      title={nicheConfig?.description}
    >
      {showLabel ? displayLabel : niche}
    </span>
  );
}
