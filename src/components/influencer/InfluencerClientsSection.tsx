import { useState } from "react";
import { Users, Plus, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

const DEFAULT_CLIENT_ID = "00000000-0000-0000-0000-000000000001";

const useInfluencerClients = (influencerId: string) => {
  return useQuery({
    queryKey: ["influencer-clients", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_clients")
        .select("*, brand_clients(id, name, logo_url)")
        .eq("influencer_id", influencerId);
      if (error) throw error;
      return data;
    },
    enabled: !!influencerId,
  });
};

const useAllBrandClients = () => {
  return useQuery({
    queryKey: ["all-brand-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_clients")
        .select("id, name, logo_url")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
};

interface Props {
  influencerId: string;
}

export function InfluencerClientsSection({ influencerId }: Props) {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const queryClient = useQueryClient();
  const { data: links, isLoading: linksLoading } = useInfluencerClients(influencerId);
  const { data: allClients, isLoading: clientsLoading } = useAllBrandClients();
  const [selectedClientId, setSelectedClientId] = useState("");

  const linkedClientIds = new Set(links?.map((l: any) => l.client_id) || []);
  const availableClients = allClients?.filter((c: any) => !linkedClientIds.has(c.id)) || [];

  const addClient = useMutation({
    mutationFn: async (clientId: string) => {
      const { error } = await supabase
        .from("influencer_clients")
        .insert({ influencer_id: influencerId, client_id: clientId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-clients", influencerId] });
      setSelectedClientId("");
      toast.success(isPtBr ? "Cliente vinculado!" : "Client linked!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const removeClient = useMutation({
    mutationFn: async (linkId: string) => {
      // Prevent removing last client — keep default
      if (links && links.length <= 1) {
        throw new Error(isPtBr ? "Deve manter pelo menos um cliente (Influencer OS)" : "Must keep at least one client (Influencer OS)");
      }
      const { error } = await supabase
        .from("influencer_clients")
        .delete()
        .eq("id", linkId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-clients", influencerId] });
      toast.success(isPtBr ? "Cliente desvinculado" : "Client unlinked");
    },
    onError: (err: any) => toast.error(err.message),
  });

  if (linksLoading || clientsLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          {isPtBr ? "Clientes / Marcas" : "Clients / Brands"}
        </CardTitle>
        <CardDescription>
          {isPtBr
            ? "Vincule clientes/marcas para roteamento de publicação"
            : "Link clients/brands for publish routing"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {links && links.length > 0 ? (
          <div className="space-y-2">
            {links.map((link: any) => {
              const client = link.brand_clients;
              const isDefault = link.client_id === DEFAULT_CLIENT_ID;
              return (
                <div key={link.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    {client?.logo_url && (
                      <img src={client.logo_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{client?.name || "—"}</p>
                      <Badge variant="outline" className="text-xs">{link.role}</Badge>
                      {isDefault && (
                        <Badge variant="secondary" className="text-xs ml-1">default</Badge>
                      )}
                    </div>
                  </div>
                  {!isDefault && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => removeClient.mutate(link.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            {isPtBr ? "Nenhum cliente vinculado" : "No clients linked"}
          </p>
        )}

        {availableClients.length > 0 && (
          <div className="flex gap-2">
            <Select value={selectedClientId} onValueChange={setSelectedClientId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder={isPtBr ? "Selecionar cliente..." : "Select client..."} />
              </SelectTrigger>
              <SelectContent>
                {availableClients.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              disabled={!selectedClientId || addClient.isPending}
              onClick={() => selectedClientId && addClient.mutate(selectedClientId)}
              className="gap-1.5"
            >
              {addClient.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {isPtBr ? "Vincular" : "Link"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
