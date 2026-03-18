import { useState } from "react";
import { UserPlus, X, Check, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  useUserOptions, 
  useAssignInfluencerOwner, 
  useAssignCampaignOwner,
  useBrandClientOptions,
  useAssignInfluencerToBrandClient
} from "@/hooks/useAssignOwner";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface OwnerAssignmentPopoverProps {
  currentOwnerId?: string | null;
  currentBrandClientId?: string | null;
  entityId: string;
  entityType: "influencer" | "campaign";
  onAssigned?: () => void;
}

export function OwnerAssignmentPopover({ 
  currentOwnerId, 
  currentBrandClientId,
  entityId, 
  entityType,
  onAssigned 
}: OwnerAssignmentPopoverProps) {
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const [open, setOpen] = useState(false);

  const { data: users, isLoading: usersLoading } = useUserOptions();
  const { data: brandClients, isLoading: brandClientsLoading } = useBrandClientOptions();
  const assignInfluencer = useAssignInfluencerOwner();
  const assignCampaign = useAssignCampaignOwner();
  const assignToBrandClient = useAssignInfluencerToBrandClient();

  const currentOwner = users?.find(u => u.id === currentOwnerId);
  const currentBrandClient = brandClients?.find(bc => bc.id === currentBrandClientId);

  // Determine display based on what type of owner is assigned
  const hasUserOwner = !!currentOwnerId;
  const hasBrandOwner = !!currentBrandClientId;

  const handleSelectUser = async (userId: string | null) => {
    if (entityType === "influencer") {
      // If selecting a user, clear brand client first
      if (userId && hasBrandOwner) {
        await assignToBrandClient.mutateAsync({ influencerId: entityId, brandClientId: null });
      }
      await assignInfluencer.mutateAsync({ influencerId: entityId, userId });
    } else {
      await assignCampaign.mutateAsync({ campaignId: entityId, userId });
    }
    setOpen(false);
    onAssigned?.();
  };

  const handleSelectBrandClient = async (brandClientId: string | null) => {
    if (entityType !== "influencer") return;
    
    // If selecting a brand client, clear user owner first
    if (brandClientId && hasUserOwner) {
      await assignInfluencer.mutateAsync({ influencerId: entityId, userId: null });
    }
    await assignToBrandClient.mutateAsync({ influencerId: entityId, brandClientId });
    setOpen(false);
    onAssigned?.();
  };

  const handleRemoveOwner = async () => {
    if (hasUserOwner) {
      await handleSelectUser(null);
    }
    if (hasBrandOwner) {
      await handleSelectBrandClient(null);
    }
  };

  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    }
    return email?.slice(0, 2).toUpperCase() || "??";
  };

  const isLoading = usersLoading || brandClientsLoading;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-8 px-2 gap-1.5 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          {hasBrandOwner && currentBrandClient ? (
            <>
              <div className="h-5 w-5 rounded bg-primary/10 flex items-center justify-center">
                <Building2 className="h-3 w-3 text-primary" />
              </div>
              <span className="max-w-[80px] truncate">{currentBrandClient.name}</span>
            </>
          ) : hasUserOwner && currentOwner ? (
            <>
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                  {getInitials(currentOwner.full_name, currentOwner.email)}
                </AvatarFallback>
              </Avatar>
              <span className="max-w-[80px] truncate">{currentOwner.full_name || currentOwner.email?.split("@")[0]}</span>
            </>
          ) : (
            <>
              <UserPlus className="h-3.5 w-3.5" />
              <span className="text-muted-foreground">{isPtBr ? "Atribuir" : "Assign"}</span>
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start" onClick={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput placeholder={isPtBr ? "Buscar..." : "Search..."} />
          <CommandList>
            <CommandEmpty>{isPtBr ? "Nenhum resultado" : "No results"}</CommandEmpty>
            
            {/* Remove option */}
            {(hasUserOwner || hasBrandOwner) && (
              <CommandGroup>
                <CommandItem 
                  onSelect={handleRemoveOwner} 
                  className="text-muted-foreground"
                >
                  <X className="mr-2 h-4 w-4" />
                  {isPtBr ? "Remover proprietário" : "Remove owner"}
                </CommandItem>
              </CommandGroup>
            )}

            {/* Brand Clients section (only for influencers) */}
            {entityType === "influencer" && brandClients && brandClients.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading={isPtBr ? "Clientes B2B" : "B2B Clients"}>
                  {brandClients.map((bc) => (
                    <CommandItem
                      key={bc.id}
                      value={`brand-${bc.name}`}
                      onSelect={() => handleSelectBrandClient(bc.id)}
                      className="flex items-center gap-2"
                    >
                      <div className="h-6 w-6 rounded bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{bc.name}</p>
                      </div>
                      {bc.id === currentBrandClientId && (
                        <Check className="h-4 w-4 text-primary" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {/* Users section */}
            <CommandSeparator />
            <CommandGroup heading={isPtBr ? "Usuários (Creators)" : "Users (Creators)"}>
              {users?.map((user) => (
                <CommandItem
                  key={user.id}
                  value={user.email || user.id}
                  onSelect={() => handleSelectUser(user.id)}
                  className="flex items-center gap-2"
                >
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs bg-muted">
                      {getInitials(user.full_name, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{user.full_name || (isPtBr ? "Sem nome" : "No name")}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  {user.id === currentOwnerId && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
