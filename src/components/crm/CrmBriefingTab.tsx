import { useState } from "react";
import { BriefQuoteManager } from "@/components/admin/BriefQuoteManager";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Loader2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUpdateCrmLead } from "@/hooks/useCrmLeads";
import { useCreateBrief, DEFAULT_BRIEF_QUESTIONS } from "@/hooks/useClientBriefs";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface CrmBriefingTabProps {
  brandClientId: string | null;
  leadId: string;
  leadName: string;
  leadEmail: string | null;
  leadWhatsapp: string | null;
  leadCompany: string | null;
}

export function CrmBriefingTab({
  brandClientId,
  leadId,
  leadName,
  leadEmail,
  leadWhatsapp,
  leadCompany,
}: CrmBriefingTabProps) {
  const [creating, setCreating] = useState(false);
  const [localBrandClientId, setLocalBrandClientId] = useState(brandClientId);
  const [justCreated, setJustCreated] = useState(false);
  const updateLead = useUpdateCrmLead();
  const createBrief = useCreateBrief();
  const queryClient = useQueryClient();

  const effectiveBrandClientId = localBrandClientId;

  const handleCreateBriefFromLead = async () => {
    if (!leadEmail) {
      toast.error("O lead precisa ter um email para criar o briefing.");
      return;
    }

    setCreating(true);
    try {
      // 1) Create minimal brand_client record
      const { data: client, error: clientErr } = await supabase
        .from("brand_clients")
        .insert({
          name: leadCompany || leadName,
          contact_name: leadName,
          contact_email: leadEmail.trim().toLowerCase(),
          whatsapp: leadWhatsapp || undefined,
        })
        .select()
        .single();

      if (clientErr) throw clientErr;

      // 2) Link lead to brand_client
      await updateLead.mutateAsync({
        id: leadId,
        related_brand_client_id: client.id,
      });

      // 3) Create briefing
      await createBrief.mutateAsync({
        brand_client_id: client.id,
        questions_json: DEFAULT_BRIEF_QUESTIONS,
      });

      setLocalBrandClientId(client.id);
      setJustCreated(true);
      toast.success("Briefing criado com sucesso!");
    } catch (e: any) {
      toast.error(`Erro ao criar briefing: ${e.message}`);
    } finally {
      setCreating(false);
    }
  };

  if (!effectiveBrandClientId) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-4">
          <FileText className="h-10 w-10 text-muted-foreground" />
          <p className="text-muted-foreground">
            Nenhum briefing criado para este lead ainda.
          </p>
          <Button onClick={handleCreateBriefFromLead} disabled={creating || !leadEmail}>
            {creating ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Criando...</>
            ) : (
              <><Plus className="h-4 w-4 mr-2" /> Criar Briefing</>
            )}
          </Button>
          {!leadEmail && (
            <p className="text-xs text-destructive">
              O lead precisa ter um email cadastrado para criar um briefing.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return <BriefQuoteManager brandClientId={effectiveBrandClientId} autoOpenLatestBrief={justCreated} />;
}
