import { useState } from "react";
import { Archive, Trash2, RotateCcw, AlertTriangle, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useArchiveInfluencer, useDeleteInfluencer } from "@/hooks/useInfluencerManagement";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

interface InfluencerManagementSectionProps {
  influencerId: string;
  influencerName: string;
  influencerHandle: string;
  influencerStatus: string;
}

export const InfluencerManagementSection = ({
  influencerId,
  influencerName,
  influencerHandle,
  influencerStatus,
}: InfluencerManagementSectionProps) => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const archiveInfluencer = useArchiveInfluencer();
  const deleteInfluencer = useDeleteInfluencer();

  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmHandle, setConfirmHandle] = useState("");
  const [confirmCheckbox, setConfirmCheckbox] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  const isArchived = influencerStatus === "Archived";

  const handleArchive = async () => {
    await archiveInfluencer.mutateAsync({ influencerId });
    setArchiveDialogOpen(false);
  };

  const handleRestore = async () => {
    await archiveInfluencer.mutateAsync({ influencerId, restore: true });
  };

  const handlePermanentDelete = async () => {
    if (!confirmCheckbox || confirmHandle.replace(/^@/, '').toLowerCase() !== influencerHandle.toLowerCase()) {
      return;
    }
    
    await deleteInfluencer.mutateAsync({ 
      influencerId, 
      confirmationHandle: confirmHandle,
      reason: deleteReason || undefined,
    });
    setDeleteDialogOpen(false);
    navigate("/dashboard");
  };

  const isDeleteEnabled = 
    confirmCheckbox && 
    confirmHandle.replace(/^@/, '').toLowerCase() === influencerHandle.toLowerCase();

  return (
    <>
      <Card className="border-destructive/30">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-muted-foreground" />
            <CardTitle>{t("admin.manage_influencer") || "Manage Influencer"}</CardTitle>
          </div>
          <CardDescription>
            {t("admin.manage_influencer_desc") || "Archive or permanently delete this influencer"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isArchived ? (
            <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
              <div>
                <p className="font-medium">{t("admin.archived_status") || "This influencer is archived"}</p>
                <p className="text-sm text-muted-foreground">
                  {t("admin.archived_desc") || "Archived influencers are hidden from the list and don't generate content."}
                </p>
              </div>
              <Button 
                variant="outline" 
                className="gap-2"
                onClick={handleRestore}
                disabled={archiveInfluencer.isPending}
              >
                <RotateCcw className="h-4 w-4" />
                {t("admin.restore") || "Restore"}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 rounded-lg border">
              <div>
                <p className="font-medium">{t("admin.archive") || "Archive Influencer"}</p>
                <p className="text-sm text-muted-foreground">
                  {t("admin.archive_desc") || "Hide from list and stop all automation. Can be restored later."}
                </p>
              </div>
              <Button 
                variant="outline" 
                className="gap-2"
                onClick={() => setArchiveDialogOpen(true)}
              >
                <Archive className="h-4 w-4" />
                {t("admin.archive") || "Archive"}
              </Button>
            </div>
          )}

          <Separator />

          <div className="flex items-center justify-between p-4 rounded-lg border border-destructive/30 bg-destructive/5">
            <div>
              <p className="font-medium text-destructive">{t("admin.delete_permanently") || "Delete Permanently"}</p>
              <p className="text-sm text-muted-foreground">
                {t("admin.delete_permanently_desc") || "Permanently remove this influencer and all associated data. This cannot be undone."}
              </p>
            </div>
            <Button 
              variant="destructive" 
              className="gap-2"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              {t("admin.delete") || "Delete"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Archive Dialog */}
      <Dialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.archive_confirm_title") || "Archive Influencer"}</DialogTitle>
            <DialogDescription>
              {t("admin.archive_confirm_desc") || "Are you sure you want to archive"} <strong>{influencerName}</strong>?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Alert>
              <Archive className="h-4 w-4" />
              <AlertDescription>
                {t("admin.archive_what_happens") || "This will:"}
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>{t("admin.archive_effect_1") || "Hide the influencer from the main list"}</li>
                  <li>{t("admin.archive_effect_2") || "Stop all content generation and scheduling"}</li>
                  <li>{t("admin.archive_effect_3") || "Cancel all pending jobs"}</li>
                  <li>{t("admin.archive_effect_4") || "Keep all data for restoration later"}</li>
                </ul>
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveDialogOpen(false)}>
              {t("action.cancel") || "Cancel"}
            </Button>
            <Button 
              onClick={handleArchive}
              disabled={archiveInfluencer.isPending}
            >
              {archiveInfluencer.isPending ? t("msg.loading") || "Processing..." : t("admin.archive") || "Archive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">{t("admin.delete_confirm_title") || "Permanently Delete Influencer"}</DialogTitle>
            <DialogDescription>
              {t("admin.delete_confirm_desc") || "This action cannot be undone. This will permanently delete"} <strong>{influencerName}</strong> {t("admin.and_all_data") || "and all associated data"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Alert className="border-destructive/50 bg-destructive/10">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <AlertDescription className="text-destructive">
                {t("admin.delete_warning") || "This will permanently remove:"}
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>{t("admin.delete_item_1") || "The influencer profile and persona"}</li>
                  <li>{t("admin.delete_item_2") || "All credentials and tokens"}</li>
                  <li>{t("admin.delete_item_3") || "All content items and media"}</li>
                  <li>{t("admin.delete_item_4") || "All jobs and history"}</li>
                </ul>
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label>{t("admin.type_handle_to_confirm") || "Type the handle to confirm"}: <strong>@{influencerHandle}</strong></Label>
              <Input
                value={confirmHandle}
                onChange={(e) => setConfirmHandle(e.target.value)}
                placeholder={`@${influencerHandle}`}
              />
            </div>

            <div className="space-y-2">
              <Label>{t("admin.reason_optional") || "Reason (optional)"}</Label>
              <Input
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder={t("admin.reason_placeholder") || "Why are you deleting this influencer?"}
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="confirm-delete"
                checked={confirmCheckbox}
                onCheckedChange={(checked) => setConfirmCheckbox(!!checked)}
              />
              <Label htmlFor="confirm-delete" className="text-sm">
                {t("admin.understand_irreversible") || "I understand this action is irreversible"}
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setDeleteDialogOpen(false);
              setConfirmHandle("");
              setConfirmCheckbox(false);
              setDeleteReason("");
            }}>
              {t("action.cancel") || "Cancel"}
            </Button>
            <Button 
              variant="destructive"
              onClick={handlePermanentDelete}
              disabled={!isDeleteEnabled || deleteInfluencer.isPending}
            >
              {deleteInfluencer.isPending ? t("msg.loading") || "Deleting..." : t("admin.delete_permanently") || "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
