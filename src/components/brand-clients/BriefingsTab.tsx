import { BriefQuoteManager } from "@/components/admin/BriefQuoteManager";

interface BriefingsTabProps {
  selectedClientId: string;
}

export function BriefingsTab({ selectedClientId }: BriefingsTabProps) {
  return <BriefQuoteManager brandClientId={selectedClientId} />;
}
