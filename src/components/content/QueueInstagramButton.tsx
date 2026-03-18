import { Instagram, Loader2, CheckCircle, Clock, AlertCircle, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePublishJobForContent, useQueueForInstagram } from "@/hooks/usePublishJobs";
import { useInstagramAccount } from "@/hooks/useInstagramAccounts";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface QueueInstagramButtonProps {
  contentItemId: string;
  influencerId: string;
  visualStatus: string;
  contentStatus: string;
  disabled?: boolean;
}

export function QueueInstagramButton({
  contentItemId,
  influencerId,
  visualStatus,
  contentStatus,
  disabled,
}: QueueInstagramButtonProps) {
  const { data: publishJob, isLoading: loadingJob } = usePublishJobForContent(contentItemId);
  const { data: igAccount } = useInstagramAccount(influencerId);
  const queueMutation = useQueueForInstagram();

  const canQueue = 
    visualStatus === "VisualGenerated" && 
    contentStatus === "Draft" &&
    !publishJob &&
    igAccount?.is_connected;

  const handleQueue = () => {
    queueMutation.mutate({ contentItemId, influencerId });
  };

  // Already posted
  if (publishJob?.status === "Posted") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                Posted
              </Badge>
              {publishJob.platform_permalink && (
                <a
                  href={publishJob.platform_permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Published to Instagram</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Publishing in progress
  if (publishJob?.status === "Publishing") {
    return (
      <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
        Publishing...
      </Badge>
    );
  }

  // Queued
  if (publishJob?.status === "Queued") {
    return (
      <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
        <Clock className="h-3 w-3 mr-1" />
        Queued
      </Badge>
    );
  }

  // Failed
  if (publishJob?.status === "Failed") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20 cursor-help">
              <AlertCircle className="h-3 w-3 mr-1" />
              Failed
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>{publishJob.last_error || "Publishing failed"}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // No Instagram connected
  if (!igAccount?.is_connected) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="sm" disabled className="gap-1.5 text-muted-foreground">
              <Instagram className="h-3.5 w-3.5" />
              Not Connected
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Connect Instagram in Influencer Settings</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Can queue
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleQueue}
      disabled={!canQueue || queueMutation.isPending || disabled || loadingJob}
      className="gap-1.5"
    >
      {queueMutation.isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Instagram className="h-3.5 w-3.5 text-pink-500" />
      )}
      Queue for Instagram
    </Button>
  );
}
