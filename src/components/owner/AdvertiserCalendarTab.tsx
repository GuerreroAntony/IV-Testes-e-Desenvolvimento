import { Megaphone, AlertCircle } from "lucide-react";
import { ContentCalendar } from "@/components/calendar/ContentCalendar";
import { useAdvertiserCalendar } from "@/hooks/useCalendarContent";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function AdvertiserCalendarTab() {
  const { data, isLoading } = useAdvertiserCalendar();
  
  const calendarDays = data?.days;
  const lockedInfluencers = data?.lockedInfluencers || [];
  
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <Megaphone className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-semibold">Calendário de Campanhas</h3>
        <span className="text-sm text-muted-foreground">(Próximos 30 dias)</span>
      </div>
      
      <p className="text-sm text-muted-foreground mb-4">
        Acompanhe o cronograma de entregas das suas campanhas. Veja quais conteúdos estão agendados 
        para cada influenciador e o status de cada entrega.
      </p>
      
      {/* Locked Influencers Warning */}
      {lockedInfluencers.length > 0 && (
        <Alert className="bg-amber-500/10 border-amber-500/30">
          <AlertCircle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-amber-700 dark:text-amber-400">
            <strong>Aviso:</strong> Alguns influenciadores ({lockedInfluencers.map(h => `@${h}`).join(', ')}) 
            têm agenda indisponível para o próximo mês devido à pendência de pagamento da mensalidade.
          </AlertDescription>
        </Alert>
      )}
      
      <ContentCalendar 
        calendarDays={calendarDays}
        isLoading={isLoading}
        viewMode="advertiser"
        emptyMessage="Nenhuma campanha com conteúdo agendado. Crie uma campanha para ver o cronograma de entregas."
      />
    </div>
  );
}
