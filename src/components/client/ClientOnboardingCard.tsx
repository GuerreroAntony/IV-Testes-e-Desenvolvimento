import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ClipboardList,
  Receipt,
  FileSignature,
  CreditCard,
  CheckCircle2,
  Lock,
  Circle,
  AlertCircle,
  Rocket,
} from "lucide-react";
import { type OnboardingStep, type StepStatus, type OnboardingResult } from "@/hooks/useClientOnboardingStatus";
import { BriefingModal } from "./onboarding/BriefingModal";
import { ProposalModal } from "./onboarding/ProposalModal";
import { ContractModal } from "./onboarding/ContractModal";
import { FinancialModal } from "./onboarding/FinancialModal";

interface ClientOnboardingCardProps {
  onboarding: OnboardingResult;
  brandClientId: string;
  /** Subscription data formatted for FinancialModal */
  subscriptionDisplay: {
    id: string;
    plan_name?: string;
    plan_code?: string;
    status: "active" | "grace" | "suspended";
    cycle_start: string;
    cycle_end: string;
    monthly_price?: number;
    is_legacy?: boolean;
  } | null;
  daysRemaining: number;
}

const stepIcons = {
  briefing: ClipboardList,
  proposal: Receipt,
  contract: FileSignature,
  financial: CreditCard,
};

const statusStyles: Record<StepStatus, { bg: string; text: string; ring: string; iconColor: string; pulse: string }> = {
  locked: {
    bg: "bg-red-50 dark:bg-red-950/40",
    text: "text-muted-foreground",
    ring: "ring-red-300 dark:ring-red-700",
    iconColor: "text-red-500 dark:text-red-400",
    pulse: "animate-pulse",
  },
  pending: {
    bg: "bg-yellow-50 dark:bg-yellow-950/40",
    text: "text-muted-foreground",
    ring: "ring-yellow-300 dark:ring-yellow-700",
    iconColor: "text-yellow-500 dark:text-yellow-400",
    pulse: "animate-pulse",
  },
  active: {
    bg: "bg-yellow-50 dark:bg-yellow-950",
    text: "text-yellow-700 dark:text-yellow-300",
    ring: "ring-yellow-300 dark:ring-yellow-700",
    iconColor: "text-yellow-500 dark:text-yellow-400",
    pulse: "animate-pulse",
  },
  done: {
    bg: "bg-green-50 dark:bg-green-950/40",
    text: "text-green-600 dark:text-green-400",
    ring: "ring-green-300 dark:ring-green-600",
    iconColor: "text-green-500 dark:text-green-400",
    pulse: "",
  },
};

function StepStatusIcon({ status }: { status: StepStatus }) {
  const styles = statusStyles[status];
  switch (status) {
    case "done":
      return <CheckCircle2 className={`h-3.5 w-3.5 ${styles.iconColor}`} />;
    case "active":
      return <AlertCircle className={`h-3.5 w-3.5 ${styles.iconColor} ${styles.pulse}`} />;
    case "locked":
      return <Lock className={`h-3.5 w-3.5 ${styles.iconColor} ${styles.pulse}`} />;
    case "pending":
      return <Circle className={`h-3.5 w-3.5 ${styles.iconColor} ${styles.pulse}`} />;
    default:
      return <Circle className="h-3.5 w-3.5" />;
  }
}

function StepStatusBadge({ status }: { status: StepStatus }) {
  const labels: Record<StepStatus, string> = {
    locked: "Bloqueado",
    pending: "Aguardando",
    active: "Ação necessária",
    done: "Concluído",
  };

  return (
    <Badge
      variant="outline"
      className={`text-[10px] px-1.5 py-0 ${
        status === "done"
          ? "border-green-400 text-green-600 dark:text-green-400"
          : status === "active" || status === "pending"
          ? "border-yellow-400 text-yellow-600 dark:text-yellow-400"
          : "border-red-300 text-red-500 dark:text-red-400"
      }`}
    >
      <StepStatusIcon status={status} />
      <span className="ml-1">{labels[status]}</span>
    </Badge>
  );
}

export function ClientOnboardingCard({
  onboarding,
  brandClientId,
  subscriptionDisplay,
  daysRemaining,
}: ClientOnboardingCardProps) {
  const [openModal, setOpenModal] = useState<string | null>(null);

  const handleStepClick = (step: OnboardingStep) => {
    if (step.status === "locked") return;
    setOpenModal(step.key);
  };

  const { steps, isComplete, data } = onboarding;

  // Completed state: compact 2x2 grid
  if (isComplete) {
    return (
      <>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Rocket className="h-5 w-5 text-primary" />
              Minha Conta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {steps.map((step) => {
                const Icon = stepIcons[step.key];
                const styles = statusStyles[step.status];
                return (
                  <button
                    key={step.key}
                    onClick={() => handleStepClick(step)}
                    className={`flex items-center gap-3 p-3 rounded-lg transition-all hover:ring-2 ${styles.bg} ${styles.ring} cursor-pointer`}
                  >
                    <div className={`p-2 rounded-lg ${styles.bg}`}>
                      <Icon className={`h-5 w-5 ${styles.text}`} />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium">{step.label}</p>
                      <p className="text-xs text-muted-foreground">{step.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Modals */}
        <OnboardingModals
          openModal={openModal}
          setOpenModal={setOpenModal}
          data={data}
          brandClientId={brandClientId}
          subscriptionDisplay={subscriptionDisplay}
          daysRemaining={daysRemaining}
        />
      </>
    );
  }

  // Onboarding stepper view
  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Rocket className="h-5 w-5 text-primary" />
            Configuração Inicial
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {steps.map((step, index) => {
              const Icon = stepIcons[step.key];
              const styles = statusStyles[step.status];
              const isLast = index === steps.length - 1;
              const isClickable = step.status !== "locked";

              const stepContent = (
                <div className="flex gap-3">
                  {/* Vertical connector */}
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ring-2 ${styles.bg} ${styles.ring} ${styles.pulse} ${
                        isClickable ? "cursor-pointer hover:scale-105 transition-transform" : "opacity-70"
                      }`}
                      onClick={() => isClickable && handleStepClick(step)}
                    >
                      <Icon className={`h-5 w-5 ${step.status === "done" ? styles.iconColor : styles.text}`} />
                    </div>
                    {!isLast && (
                      <div
                        className={`w-0.5 flex-1 min-h-[20px] my-1 ${
                          step.status === "done" ? "bg-primary/30" : "bg-border"
                        }`}
                      />
                    )}
                  </div>

                  {/* Step content */}
                  <div
                    className={`flex-1 pb-4 ${isClickable ? "cursor-pointer" : ""}`}
                    onClick={() => isClickable && handleStepClick(step)}
                  >
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className={`font-medium text-sm ${isClickable ? "" : "text-muted-foreground"}`}>
                        {step.label}
                      </p>
                      <StepStatusBadge status={step.status} />
                    </div>
                    <p className="text-xs text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              );

              if (step.status === "locked") {
                return (
                  <TooltipProvider key={step.key}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>{stepContent}</div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Complete o passo anterior para desbloquear</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                );
              }

              return <div key={step.key}>{stepContent}</div>;
            })}
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      <OnboardingModals
        openModal={openModal}
        setOpenModal={setOpenModal}
        data={data}
        brandClientId={brandClientId}
        subscriptionDisplay={subscriptionDisplay}
        daysRemaining={daysRemaining}
      />
    </>
  );
}

// Extracted modal rendering
function OnboardingModals({
  openModal,
  setOpenModal,
  data,
  brandClientId,
  subscriptionDisplay,
  daysRemaining,
}: {
  openModal: string | null;
  setOpenModal: (v: string | null) => void;
  data: OnboardingResult["data"];
  brandClientId: string;
  subscriptionDisplay: ClientOnboardingCardProps["subscriptionDisplay"];
  daysRemaining: number;
}) {
  return (
    <>
      <BriefingModal
        open={openModal === "briefing"}
        onOpenChange={(v) => !v && setOpenModal(null)}
        briefing={data.briefing}
        brandClientId={brandClientId}
      />
      <ProposalModal
        open={openModal === "proposal"}
        onOpenChange={(v) => !v && setOpenModal(null)}
        proposal={data.proposal}
        brandClientId={brandClientId}
      />
      <ContractModal
        open={openModal === "contract"}
        onOpenChange={(v) => !v && setOpenModal(null)}
        contract={data.contract}
        brandClientId={brandClientId}
      />
      <FinancialModal
        open={openModal === "financial"}
        onOpenChange={(v) => !v && setOpenModal(null)}
        subscription={subscriptionDisplay}
        daysRemaining={daysRemaining}
      />
    </>
  );
}
