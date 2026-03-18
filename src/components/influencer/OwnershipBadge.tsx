import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  User, 
  Building2, 
  CheckCircle, 
  Clock, 
  Shield,
  UserCheck,
  XCircle,
  Trash2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getAdminSessionToken } from "@/lib/adminSession";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface OwnershipBadgeProps {
  influencerId: string;
  influencerName?: string;
  influencerHandle?: string;
  createdBy: string | null;
  ownerType: string | null;
  subscriptionStatus: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  isAdmin?: boolean;
  onApproved?: () => void;
  onDeleted?: () => void;
}

interface OwnerProfile {
  email: string;
  full_name: string | null;
}

export function OwnershipBadge({
  influencerId,
  influencerName,
  influencerHandle,
  createdBy,
  ownerType,
  subscriptionStatus,
  approvedAt,
  approvedBy,
  isAdmin = false,
  onApproved,
  onDeleted,
}: OwnershipBadgeProps) {
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null);
  const [approverProfile, setApproverProfile] = useState<OwnerProfile | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Fetch owner profile if created_by exists
  useEffect(() => {
    if (createdBy) {
      supabase
        .from("profiles")
        .select("email, full_name")
        .eq("id", createdBy)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setOwnerProfile(data);
        });
    }
  }, [createdBy]);

  // Fetch approver profile if approved_by exists
  useEffect(() => {
    if (approvedBy) {
      supabase
        .from("profiles")
        .select("email, full_name")
        .eq("id", approvedBy)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setApproverProfile(data);
        });
    }
  }, [approvedBy]);

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      const sessionToken = getAdminSessionToken();
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-influencers", {
          body: { action: "approve", sessionToken, influencerId },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
      } else {
        // Fallback for environments where user auth is present
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Usuário não autenticado");

        const { error } = await supabase
          .from("influencers")
          .update({
            subscription_status: "active",
            approved_at: new Date().toISOString(),
            approved_by: user.id,
            status: "Active",
          })
          .eq("id", influencerId);

        if (error) throw error;

        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "Published",
          message: "Influenciador aprovado por admin",
          payload: { action: "admin_approved", approved_by: user.id },
        });
      }

      toast.success("Influenciador aprovado e ativado!");
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      onApproved?.();
    } catch (error: any) {
      console.error("Error approving influencer:", error);
      toast.error(error.message || "Erro ao aprovar influenciador");
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.error("Informe o motivo da rejeição");
      return;
    }

    setIsRejecting(true);
    try {
      const sessionToken = getAdminSessionToken();
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-influencers", {
          body: { action: "reject", sessionToken, influencerId, rejectionReason },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
      } else {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Usuário não autenticado");

        const { error } = await supabase
          .from("influencers")
          .update({
            subscription_status: "rejected",
            status: "Archived",
            archived_at: new Date().toISOString(),
            notes: `REJEITADO: ${rejectionReason}`,
          })
          .eq("id", influencerId);

        if (error) throw error;

        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "Paused",
          message: `Influenciador rejeitado: ${rejectionReason}`,
          payload: { action: "admin_rejected", rejected_by: user.id, reason: rejectionReason },
        });
      }

      toast.success("Influenciador rejeitado");
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      onApproved?.();
    } catch (error: any) {
      console.error("Error rejecting influencer:", error);
      toast.error(error.message || "Erro ao rejeitar influenciador");
    } finally {
      setIsRejecting(false);
      setRejectionReason("");
    }
  };

  const handleDelete = async () => {
    // Normalize both values: remove @ and lowercase for comparison
    const normalizedInput = deleteConfirmName.replace(/^@/, '').toLowerCase().trim();
    const normalizedExpected = (influencerHandle || influencerName || '').replace(/^@/, '').toLowerCase().trim();
    
    if (normalizedExpected && normalizedInput !== normalizedExpected) {
      toast.error("O valor digitado não corresponde");
      return;
    }

    setIsDeleting(true);
    try {
      // Use the delete-influencer edge function for complete cleanup
      // confirmationHandle is the influencer's handle (required by backend)
      const { data, error } = await supabase.functions.invoke("delete-influencer", {
        body: { 
          influencerId, 
          confirmationHandle: influencerHandle || deleteConfirmName,
          reason: "Admin requested permanent deletion",
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success("Influenciador deletado permanentemente");
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      onDeleted?.();
      navigate("/");
    } catch (error: any) {
      console.error("Error deleting influencer:", error);
      toast.error(error.message || "Erro ao deletar influenciador");
    } finally {
      setIsDeleting(false);
      setDeleteConfirmName("");
    }
  };


  // Helper to check if delete confirmation is valid
  const isDeleteConfirmationValid = () => {
    if (!deleteConfirmName) return false;
    const normalizedInput = deleteConfirmName.replace(/^@/, '').toLowerCase().trim();
    const normalizedExpected = (influencerHandle || influencerName || '').replace(/^@/, '').toLowerCase().trim();
    return normalizedInput === normalizedExpected;
  };

  const isUserCreated = ownerType === "user_created" || ownerType === "user";
  const isInternal = ownerType === "internal" || !ownerType;
  const isPendingApproval = subscriptionStatus === "pending_approval";
  const isRejected = subscriptionStatus === "rejected";
  const isApproved = !!approvedAt && !isRejected;

  if (isInternal && !createdBy) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="gap-1 bg-blue-500/10 text-blue-600 border-blue-500/30">
              <Building2 className="h-3 w-3" />
              Sistema
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>Influenciador criado internamente pela plataforma</p>
          </TooltipContent>
        </Tooltip>

        {/* Admin can delete even system influencers */}
        {isAdmin && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button 
                size="sm" 
                variant="ghost"
                className="gap-1 h-6 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3 w-3" />
                Deletar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                  <Trash2 className="h-5 w-5" />
                  Deletar Influenciador
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Esta ação é <span className="font-bold text-destructive">permanente e irreversível</span>.
                  <br /><br />
                  Todos os dados serão removidos:
                  <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                    <li>Persona e regras de conteúdo</li>
                    <li>Todo conteúdo gerado</li>
                    <li>Histórico de atividades</li>
                    <li>Arquivos de mídia</li>
                  </ul>
                  <div className="mt-4">
                    <Label htmlFor="confirm-name">Digite "@{influencerHandle || influencerName}" para confirmar:</Label>
                    <Input
                      id="confirm-name"
                      value={deleteConfirmName}
                      onChange={(e) => setDeleteConfirmName(e.target.value)}
                      placeholder={`@${influencerHandle || influencerName}`}
                      className="mt-2"
                    />
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeleteConfirmName("")}>Cancelar</AlertDialogCancel>
                <AlertDialogAction 
                  onClick={handleDelete} 
                  disabled={isDeleting || !isDeleteConfirmationValid()}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeleting ? "Deletando..." : "Deletar Permanentemente"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Owner Badge */}
      {createdBy && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="gap-1 bg-purple-500/10 text-purple-600 border-purple-500/30">
              <User className="h-3 w-3" />
              {ownerProfile?.full_name || ownerProfile?.email?.split("@")[0] || "Usuário"}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p className="font-medium">Proprietário</p>
            <p className="text-xs text-muted-foreground">{ownerProfile?.email}</p>
          </TooltipContent>
        </Tooltip>
      )}

      {/* Approval Status */}
      {isPendingApproval && !isApproved && !isRejected && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="gap-1 bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
              <Clock className="h-3 w-3" />
              Aguardando Aprovação
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>Este influenciador foi criado por um usuário e aguarda aprovação de um administrador</p>
          </TooltipContent>
        </Tooltip>
      )}

      {isRejected && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="gap-1 bg-red-500/10 text-red-600 border-red-500/30">
              <XCircle className="h-3 w-3" />
              Rejeitado
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>Este influenciador foi rejeitado pelo administrador</p>
          </TooltipContent>
        </Tooltip>
      )}

      {isApproved && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-600 border-green-500/30">
              <CheckCircle className="h-3 w-3" />
              Aprovado
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p className="font-medium">Aprovado por</p>
            <p className="text-xs text-muted-foreground">
              {approverProfile?.full_name || approverProfile?.email || "Admin"}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date(approvedAt).toLocaleDateString("pt-BR")}
            </p>
          </TooltipContent>
        </Tooltip>
      )}

      {/* Admin Actions */}
      {isAdmin && (
        <div className="flex items-center gap-1">
          {/* Approve Button */}
          {isPendingApproval && !isApproved && !isRejected && (
            <>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="sm" 
                    variant="default"
                    className="gap-1 h-6 text-xs"
                    disabled={isApproving}
                  >
                    <Shield className="h-3 w-3" />
                    Aprovar
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2">
                      <UserCheck className="h-5 w-5 text-primary" />
                      Aprovar Influenciador
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Você está prestes a aprovar este influenciador criado por{" "}
                      <span className="font-medium text-foreground">
                        {ownerProfile?.full_name || ownerProfile?.email || "um usuário"}
                      </span>.
                      <br /><br />
                      Ao aprovar:
                      <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>O influenciador será ativado automaticamente</li>
                        <li>O proprietário poderá gerenciá-lo normalmente</li>
                        <li>O conteúdo começará a ser gerado conforme o plano</li>
                      </ul>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleApprove} disabled={isApproving}>
                      {isApproving ? "Aprovando..." : "Confirmar Aprovação"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {/* Reject Button */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="gap-1 h-6 text-xs text-red-600 border-red-300 hover:bg-red-50 hover:text-red-700"
                    disabled={isRejecting}
                  >
                    <XCircle className="h-3 w-3" />
                    Rejeitar
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2 text-red-600">
                      <XCircle className="h-5 w-5" />
                      Rejeitar Influenciador
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                      <div>
                        <p>
                          Você está prestes a rejeitar este influenciador criado por{" "}
                          <span className="font-medium text-foreground">
                            {ownerProfile?.full_name || ownerProfile?.email || "um usuário"}
                          </span>.
                        </p>
                        <p className="mt-2">O influenciador será arquivado e o proprietário será notificado.</p>
                        <div className="mt-4">
                          <Label htmlFor="rejection-reason">Motivo da rejeição *</Label>
                          <Textarea
                            id="rejection-reason"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Ex: Perfil não atende aos critérios da plataforma..."
                            className="mt-2"
                            rows={3}
                          />
                        </div>
                      </div>
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setRejectionReason("")}>Cancelar</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={handleReject} 
                      disabled={isRejecting || !rejectionReason.trim()}
                      className="bg-red-600 text-white hover:bg-red-700"
                    >
                      {isRejecting ? "Rejeitando..." : "Confirmar Rejeição"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}

          {/* Delete Button - Always available for admins */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button 
                size="sm" 
                variant="ghost"
                className="gap-1 h-6 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3 w-3" />
                Deletar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                  <Trash2 className="h-5 w-5" />
                  Deletar Influenciador
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div>
                    <p>
                      Esta ação é <span className="font-bold text-destructive">permanente e irreversível</span>.
                    </p>
                    <p className="mt-2">Todos os dados serão removidos:</p>
                    <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                      <li>Persona e regras de conteúdo</li>
                      <li>Todo conteúdo gerado</li>
                      <li>Histórico de atividades</li>
                      <li>Arquivos de mídia</li>
                      <li>Dados de precificação</li>
                    </ul>
                    {(influencerHandle || influencerName) && (
                      <div className="mt-4">
                        <Label htmlFor="confirm-name-user">Digite "@{influencerHandle || influencerName}" para confirmar:</Label>
                        <Input
                          id="confirm-name-user"
                          value={deleteConfirmName}
                          onChange={(e) => setDeleteConfirmName(e.target.value)}
                          placeholder={`@${influencerHandle || influencerName}`}
                          className="mt-2"
                        />
                      </div>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeleteConfirmName("")}>Cancelar</AlertDialogCancel>
                <AlertDialogAction 
                  onClick={handleDelete} 
                  disabled={isDeleting || !isDeleteConfirmationValid()}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {isDeleting ? "Deletando..." : "Deletar Permanentemente"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
