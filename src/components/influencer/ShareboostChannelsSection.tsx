import { useState } from "react";
import { Send, Plus, Trash2, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

const useAllShareboostAccounts = () => {
  return useQuery({
    queryKey: ["all-shareboost-accounts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shareboost_accounts")
        .select("*, shareboost_integrations(brand_clients(name))")
        .eq("platform", "instagram");
      if (error) throw error;
      return data;
    },
  });
};

const useInfluencerShareboostLinks = (influencerId: string) => {
  return useQuery({
    queryKey: ["influencer-shareboost-links", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_shareboost_links")
        .select("*, shareboost_accounts(id, account_id, display_name, platform, avatar_url)")
        .eq("influencer_id", influencerId);
      if (error) throw error;
      return data;
    },
    enabled: !!influencerId,
  });
};

interface Props {
  influencerId: string;
}

export function ShareboostChannelsSection({ influencerId }: Props) {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const queryClient = useQueryClient();

  const { data: allAccounts, isLoading: accountsLoading } = useAllShareboostAccounts();
  const { data: links, isLoading: linksLoading } = useInfluencerShareboostLinks(influencerId);

  const [selectedAccountId, setSelectedAccountId] = useState("");

  const linkedAccountIds = new Set(links?.map((l: any) => l.shareboost_account_id) || []);

  const availableAccounts = allAccounts?.filter((a: any) => !linkedAccountIds.has(a.id)) || [];

  const addLink = useMutation({
    mutationFn: async (shareboostAccountId: string) => {
      const { error } = await supabase
        .from("influencer_shareboost_links")
        .insert({ influencer_id: influencerId, shareboost_account_id: shareboostAccountId });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-shareboost-links", influencerId] });
      setSelectedAccountId("");
      toast.success(isPtBr ? "Canal vinculado!" : "Channel linked!");
      
      // Auto-trigger metrics sync for the newly connected influencer
      supabase.functions.invoke("shareboost-sync-analytics", {
        body: { influencer_id: influencerId },
      }).then(({ error }) => {
        if (error) {
          console.warn("Auto-sync after link failed:", error);
        } else {
          toast.success(isPtBr ? "Sincronização de métricas iniciada!" : "Metrics sync started!");
        }
      });
    },
    onError: (err: any) => toast.error(err.message),
  });

  const removeLink = useMutation({
    mutationFn: async (linkId: string) => {
      const { error } = await supabase
        .from("influencer_shareboost_links")
        .delete()
        .eq("id", linkId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-shareboost-links", influencerId] });
      toast.success(isPtBr ? "Canal desvinculado" : "Channel unlinked");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const toggleEnabled = useMutation({
    mutationFn: async ({ linkId, enabled }: { linkId: string; enabled: boolean }) => {
      const { error } = await supabase
        .from("influencer_shareboost_links")
        .update({ enabled })
        .eq("id", linkId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-shareboost-links", influencerId] });
    },
  });

  if (accountsLoading || linksLoading) {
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
          <Send className="h-5 w-5 text-blue-500" />
          {isPtBr ? "Canais Shareboost" : "Shareboost Channels"}
        </CardTitle>
        <CardDescription>
          {isPtBr
            ? "Vincule contas do Shareboost para publicação automática"
            : "Link Shareboost accounts for automatic publishing"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Linked channels */}
        {links && links.length > 0 ? (
          <div className="space-y-2">
            {links.map((link: any) => {
              const acc = link.shareboost_accounts;
              return (
                <div key={link.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-3">
                    {acc?.avatar_url && (
                      <img src={acc.avatar_url} alt="" className="h-8 w-8 rounded-full" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{acc?.display_name || acc?.account_id}</p>
                      <Badge variant="outline" className="text-xs">{acc?.platform}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={link.enabled}
                      onCheckedChange={(enabled) => toggleEnabled.mutate({ linkId: link.id, enabled })}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => removeLink.mutate(link.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            {isPtBr ? "Nenhum canal vinculado" : "No channels linked"}
          </p>
        )}

        {/* Add new link */}
        {availableAccounts.length > 0 && (
          <div className="flex gap-2">
            <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder={isPtBr ? "Selecionar canal..." : "Select channel..."} />
              </SelectTrigger>
              <SelectContent>
                {availableAccounts.map((acc: any) => (
                  <SelectItem key={acc.id} value={acc.id}>
                    {acc.display_name} ({acc.platform})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              disabled={!selectedAccountId || addLink.isPending}
              onClick={() => selectedAccountId && addLink.mutate(selectedAccountId)}
              className="gap-1.5"
            >
              {addLink.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {isPtBr ? "Vincular" : "Link"}
            </Button>
          </div>
        )}

        {availableAccounts.length === 0 && (!links || links.length === 0) && (
          <p className="text-xs text-muted-foreground">
            {isPtBr
              ? "Configure a integração Shareboost em Settings → Integrações primeiro."
              : "Configure Shareboost integration in Settings → Integrations first."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
