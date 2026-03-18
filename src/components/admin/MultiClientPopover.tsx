import { useState } from "react";
import { Users, Check, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const DEFAULT_CLIENT_ID = "00000000-0000-0000-0000-000000000001";

interface MultiClientPopoverProps {
  influencerId: string;
}

export function MultiClientPopover({ influencerId }: MultiClientPopoverProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: links } = useQuery({
    queryKey: ["influencer-clients", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_clients")
        .select("id, client_id, brand_clients(id, name)")
        .eq("influencer_id", influencerId);
      if (error) throw error;
      return data || [];
    },
    enabled: !!influencerId,
  });

  const { data: allClients } = useQuery({
    queryKey: ["all-brand-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_clients")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return data || [];
    },
  });

  const linkedClientIds = new Set(links?.map((l: any) => l.client_id) || []);

  const toggleClient = useMutation({
    mutationFn: async (clientId: string) => {
      if (linkedClientIds.has(clientId)) {
        // Remove — but prevent removing if it's the last one
        if (linkedClientIds.size <= 1) {
          throw new Error("Deve manter pelo menos um cliente");
        }
        // If removing the last non-default client, ensure default stays
        const link = links?.find((l: any) => l.client_id === clientId);
        if (!link) return;
        const { error } = await supabase
          .from("influencer_clients")
          .delete()
          .eq("id", link.id);
        if (error) throw error;

        // If after removal only nothing remains, add default back
        const remaining = links!.filter((l: any) => l.client_id !== clientId);
        if (remaining.length === 0) {
          await supabase
            .from("influencer_clients")
            .upsert(
              { influencer_id: influencerId, client_id: DEFAULT_CLIENT_ID },
              { onConflict: "influencer_id,client_id" }
            );
        }
      } else {
        // Add
        const { error } = await supabase
          .from("influencer_clients")
          .insert({ influencer_id: influencerId, client_id: clientId });
        if (error) {
          if (error.code === "23505") return; // duplicate, ignore
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-clients", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  const clientNames = links?.map((l: any) => ({
    name: (l.brand_clients as any)?.name || "—",
    isDefault: l.client_id === DEFAULT_CLIENT_ID,
  })) || [];

  const MAX_VISIBLE = 2;
  const visibleClients = clientNames.slice(0, MAX_VISIBLE);
  const extraCount = clientNames.length - MAX_VISIBLE;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-auto min-h-[28px] px-1.5 gap-1 text-xs flex-wrap justify-start max-w-[200px]"
          onClick={(e) => e.stopPropagation()}
        >
          {clientNames.length === 0 ? (
            <>
              <Users className="h-3.5 w-3.5" />
              <span className="text-muted-foreground">Clientes</span>
            </>
          ) : (
            <>
              {visibleClients.map((c, i) => (
                <TooltipProvider key={i}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge
                        variant="outline"
                        className={`text-[10px] h-5 px-1.5 max-w-[80px] truncate ${
                          c.isDefault ? "bg-primary/10 border-primary/30 text-primary" : ""
                        }`}
                      >
                        {c.isDefault ? "IO" : c.name}
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent><p className="text-xs">{c.name}{c.isDefault ? " (default)" : ""}</p></TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ))}
              {extraCount > 0 && (
                <Badge variant="secondary" className="text-[10px] h-5 px-1.5">
                  +{extraCount}
                </Badge>
              )}
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start" onClick={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput placeholder="Buscar cliente..." />
          <CommandList>
            <CommandEmpty>Nenhum cliente encontrado</CommandEmpty>
            <CommandGroup heading="Clientes / Marcas">
              {allClients?.map((client) => {
                const isLinked = linkedClientIds.has(client.id);
                const isDefault = client.id === DEFAULT_CLIENT_ID;
                return (
                  <CommandItem
                    key={client.id}
                    value={client.name}
                    onSelect={() => {
                      if (isDefault && isLinked && linkedClientIds.size <= 1) {
                        toast.error("Não é possível remover o último cliente");
                        return;
                      }
                      toggleClient.mutate(client.id);
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className={`h-4 w-4 rounded border flex items-center justify-center ${
                      isLinked ? "bg-primary border-primary" : "border-muted-foreground/30"
                    }`}>
                      {isLinked && <Check className="h-3 w-3 text-primary-foreground" />}
                    </div>
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="flex-1 truncate text-sm">{client.name}</span>
                    {isDefault && (
                      <Badge variant="secondary" className="text-[9px] h-4 px-1">default</Badge>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
