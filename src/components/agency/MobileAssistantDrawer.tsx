import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CreativeAssistantSidebar } from "./CreativeAssistantSidebar";
import { Sparkles } from "lucide-react";
import type { FormatOption } from "./quickCreationFormats";

interface MobileAssistantDrawerProps {
  description: string;
  productOffer: string;
  objective: string;
  brandGuideActive: boolean;
  brandGuideRules?: string | null;
  selectedFormat?: FormatOption | null;
}

export function MobileAssistantDrawer(props: MobileAssistantDrawerProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="lg:hidden fixed bottom-6 right-6 z-50 gap-2 shadow-lg border-primary/30 bg-card/95 backdrop-blur-sm"
        >
          <Sparkles className="h-4 w-4 text-primary" />
          Assistente
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[340px] sm:w-[380px] p-0">
        <SheetHeader className="p-6 pb-0">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Assistente Criativo
          </SheetTitle>
        </SheetHeader>
        <div className="p-6 pt-4">
          <CreativeAssistantSidebar {...props} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
