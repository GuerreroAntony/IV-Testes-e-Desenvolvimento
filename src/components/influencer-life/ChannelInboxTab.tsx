import { useState } from "react";
import { useChannelMessages, useAddChannelMessage, useSimulateDecision } from "@/hooks/useInfluencerAgent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Send, Bot, Loader2, Smartphone, Instagram } from "lucide-react";
import { format } from "date-fns";

interface Props {
  influencerId: string;
}

const CHANNELS = [
  { value: "whatsapp", label: "WhatsApp", icon: Smartphone },
  { value: "instagram_dm", label: "Instagram DM", icon: Instagram },
  { value: "instagram_comment", label: "Instagram Comment", icon: MessageSquare },
];

export function ChannelInboxTab({ influencerId }: Props) {
  const [channel, setChannel] = useState("whatsapp");
  const [senderName, setSenderName] = useState("");
  const [messageText, setMessageText] = useState("");
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const { data: messages, isLoading } = useChannelMessages(influencerId, channel);
  const addMessage = useAddChannelMessage();
  const simulate = useSimulateDecision();

  const handleSend = () => {
    if (!messageText.trim()) return;
    addMessage.mutate({
      influencer_id: influencerId,
      channel,
      sender_name: senderName || "Seguidor",
      message_text: messageText,
    });
    setMessageText("");
    setSenderName("");
  };

  const handleSimulateResponse = (msgId: string) => {
    setRespondingId(msgId);
    simulate.mutate(
      {
        influencer_id: influencerId,
        decision_type: "channel_response",
        trigger_source: "channel_message",
        channel_message_id: msgId,
      },
      { onSettled: () => setRespondingId(null) }
    );
  };

  const channelInfo = CHANNELS.find(c => c.value === channel) || CHANNELS[0];

  return (
    <div className="space-y-3">
      {/* Channel selector */}
      <div className="flex items-center gap-2">
        {CHANNELS.map(ch => (
          <Button
            key={ch.value}
            size="sm"
            variant={channel === ch.value ? "default" : "outline"}
            onClick={() => setChannel(ch.value)}
            className="text-xs"
          >
            <ch.icon className="h-3.5 w-3.5 mr-1" />
            {ch.label}
          </Button>
        ))}
      </div>

      {/* Compose */}
      <div className="p-3 rounded-lg border bg-muted/30 space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Simular mensagem recebida</p>
        <div className="flex gap-2">
          <Input
            placeholder="Nome do remetente"
            value={senderName}
            onChange={e => setSenderName(e.target.value)}
            className="h-8 text-xs w-32"
          />
          <Input
            placeholder="Escrever mensagem..."
            value={messageText}
            onChange={e => setMessageText(e.target.value)}
            className="h-8 text-xs flex-1"
            onKeyDown={e => e.key === "Enter" && handleSend()}
          />
          <Button size="sm" onClick={handleSend} disabled={addMessage.isPending || !messageText.trim()}>
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      {isLoading ? (
        <div className="text-sm text-muted-foreground p-4">Carregando...</div>
      ) : !messages || messages.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <channelInfo.icon className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Nenhuma mensagem em {channelInfo.label}.</p>
          <p className="text-xs mt-1">Envie uma mensagem simulada acima.</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {messages.map(msg => (
            <div key={msg.id} className="p-3 rounded-lg border bg-card text-sm space-y-2">
              {/* Inbound message */}
              <div className="flex items-start gap-2">
                <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold shrink-0">
                  {(msg.sender_name || "?")[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-xs">{msg.sender_name || "Desconhecido"}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {format(new Date(msg.created_at), "HH:mm")}
                    </span>
                    <Badge variant="outline" className="text-[10px]">{msg.channel}</Badge>
                  </div>
                  <p className="mt-0.5 text-foreground">{msg.message_text}</p>
                </div>
              </div>

              {/* Response */}
              {msg.response_text ? (
                <div className="flex items-start gap-2 ml-6 p-2 bg-primary/5 rounded-lg">
                  <Bot className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-primary">Resposta do agente</p>
                    <p className="text-xs mt-0.5">{msg.response_text}</p>
                    {msg.responded_at && (
                      <span className="text-[10px] text-muted-foreground">
                        {format(new Date(msg.responded_at), "HH:mm")}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-6 text-xs h-7"
                  onClick={() => handleSimulateResponse(msg.id)}
                  disabled={respondingId === msg.id}
                >
                  {respondingId === msg.id ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <Bot className="h-3 w-3 mr-1" />
                  )}
                  Simular Resposta
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
