import { Dialog, DialogContent } from "@/components/ui/dialog";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { NicheType } from "@/types/database";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ProfilePhotoLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  photoUrl: string | null;
  name: string;
  handle: string; // Already formatted with @ prefix
  niche: NicheType;
}

export function ProfilePhotoLightbox({
  open,
  onOpenChange,
  photoUrl,
  name,
  handle,
  niche,
}: ProfilePhotoLightboxProps) {
  if (!photoUrl) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 overflow-hidden bg-background/95 backdrop-blur-sm border-border/50">
        <div className="relative">
          <img
            src={photoUrl}
            alt={`${name}'s profile photo`}
            className="w-full aspect-square object-cover"
          />
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm hover:bg-background"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">{name}</h3>
              <p className="text-sm text-muted-foreground font-mono">{handle}</p>
            </div>
            <NicheBadge niche={niche} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
