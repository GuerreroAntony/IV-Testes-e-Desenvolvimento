import { CalendarIcon, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ContentCalendar } from "@/components/calendar/ContentCalendar";
import { useCreatorCalendar } from "@/hooks/useCalendarContent";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export function CreatorCalendarTab() {
  const navigate = useNavigate();
  const { data, isLoading } = useCreatorCalendar();
  
  const calendarDays = data?.days;
  const subscriptionStatus = data?.subscriptionStatus;
  
  const showPaymentWarning = subscriptionStatus && !subscriptionStatus.canAccessNextMonth;
  
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <CalendarIcon className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-semibold">Calendário de Conteúdo</h3>
        <span className="text-sm text-muted-foreground">(Próximos 30 dias)</span>
      </div>
      
      <p className="text-sm text-muted-foreground mb-4">
        Visualize todo o conteúdo agendado para seus influenciadores. Clique em um item para ver detalhes, 
        baixar imagens e copiar textos para postagem manual.
      </p>
      
      {/* Payment Warning */}
      {showPaymentWarning && (
        <Alert className="bg-amber-500/10 border-amber-500/30">
          <AlertCircle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="flex items-center justify-between w-full">
            <span className="text-amber-700 dark:text-amber-400">
              <strong>Atenção:</strong> Para liberar o calendário de{" "}
              {subscriptionStatus.nextMonthStart && format(subscriptionStatus.nextMonthStart, "MMMM 'de' yyyy", { locale: ptBR })},
              é necessário confirmar o pagamento da mensalidade.
            </span>
            <Button 
              size="sm" 
              variant="outline"
              className="ml-4 border-amber-500/50 text-amber-600 hover:bg-amber-500/10"
              onClick={() => navigate("/ads/campaign")}
            >
              Regularizar pagamento
            </Button>
          </AlertDescription>
        </Alert>
      )}
      
      <ContentCalendar 
        calendarDays={calendarDays}
        isLoading={isLoading}
        viewMode="creator"
        emptyMessage="Nenhum conteúdo agendado. Crie campanhas ou aguarde a geração de conteúdo orgânico."
      />
    </div>
  );
}
