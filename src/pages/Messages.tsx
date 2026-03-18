import { useState, useMemo } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useConversations, useThreadMessages, useSendReply, useMarkAsRead, type Conversation } from "@/hooks/useConversations";
import { useLanguage } from "@/contexts/LanguageContext";
import { MessageSquare, Send, Music2, Instagram, Bot, Search, User, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";

const platformConfig: Record<string, { icon: any; color: string; bgColor: string }> = {
  tiktok: { icon: Music2, color: "text-pink-500", bgColor: "bg-pink-500/10" },
  instagram: { icon: Instagram, color: "text-purple-500", bgColor: "bg-purple-500/10" },
};

interface ThreadGroup {
  threadId: string;
  senderUsername: string;
  senderId: string;
  platform: string;
  influencerId: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export default function Messages() {
  const { t, language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const locale = isPtBr ? ptBR : enUS;

  const { data: conversations, isLoading } = useConversations();
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: threadMessages } = useThreadMessages(selectedThread);
  const sendReply = useSendReply();
  const markAsRead = useMarkAsRead();

  // Group conversations by thread
  const threads = useMemo(() => {
    if (!conversations) return [];

    const grouped = new Map<string, ThreadGroup>();

    for (const msg of conversations) {
      const key = msg.thread_id || msg.sender_id;
      const existing = grouped.get(key);

      if (!existing || new Date(msg.created_at) > new Date(existing.lastMessageAt)) {
        const unreadCount = conversations.filter(
          (c) => (c.thread_id || c.sender_id) === key && !c.is_read && c.direction === "inbound"
        ).length;

        grouped.set(key, {
          threadId: key,
          senderUsername: msg.direction === "inbound" ? (msg.sender_username || msg.sender_id) : (existing?.senderUsername || msg.sender_username || ""),
          senderId: msg.direction === "inbound" ? msg.sender_id : (existing?.senderId || msg.sender_id),
          platform: msg.platform,
          influencerId: msg.influencer_id,
          lastMessage: msg.message_text || "",
          lastMessageAt: msg.created_at,
          unreadCount,
        });
      }
    }

    return Array.from(grouped.values()).sort(
      (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
    );
  }, [conversations]);

  const filteredThreads = threads.filter(
    (t) =>
      !searchQuery ||
      t.senderUsername?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedThreadData = threads.find((t) => t.threadId === selectedThread);

  const handleSelectThread = (threadId: string) => {
    setSelectedThread(threadId);
    markAsRead.mutate(threadId);
  };

  const handleSendReply = () => {
    if (!replyText.trim() || !selectedThread || !selectedThreadData) return;

    const firstInbound = conversations?.find(
      (c) => (c.thread_id || c.sender_id) === selectedThread && c.direction === "inbound"
    );

    if (!firstInbound) return;

    sendReply.mutate(
      {
        conversationId: firstInbound.id,
        influencerId: selectedThreadData.influencerId,
        replyText: replyText.trim(),
      },
      {
        onSuccess: () => setReplyText(""),
      }
    );
  };

  const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  return (
    <DashboardLayout>
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <MessageSquare className="h-6 w-6" />
              {isPtBr ? "Mensagens" : "Messages"}
              {totalUnread > 0 && (
                <Badge variant="destructive" className="ml-2">{totalUnread}</Badge>
              )}
            </h1>
            <p className="text-muted-foreground">
              {isPtBr ? "Inbox unificado de DMs — TikTok e Instagram" : "Unified DM inbox — TikTok and Instagram"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-220px)]">
          {/* Thread List */}
          <Card className="lg:col-span-1 flex flex-col">
            <CardHeader className="pb-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={isPtBr ? "Buscar conversas..." : "Search conversations..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 overflow-hidden">
              <ScrollArea className="h-full">
                {isLoading ? (
                  <div className="space-y-2 p-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full p-8 text-muted-foreground">
                    <MessageSquare className="h-12 w-12 mb-2 opacity-30" />
                    <p className="text-sm">{isPtBr ? "Nenhuma conversa ainda" : "No conversations yet"}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredThreads.map((thread) => {
                      const config = platformConfig[thread.platform] || platformConfig.tiktok;
                      const PlatformIcon = config.icon;
                      const isSelected = selectedThread === thread.threadId;

                      return (
                        <button
                          key={thread.threadId}
                          onClick={() => handleSelectThread(thread.threadId)}
                          className={`w-full text-left p-3 hover:bg-muted/50 transition-colors ${
                            isSelected ? "bg-muted/70" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-1.5 rounded-full ${config.bgColor} mt-0.5`}>
                              <PlatformIcon className={`h-3.5 w-3.5 ${config.color}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-sm truncate">
                                  @{thread.senderUsername}
                                </span>
                                {thread.unreadCount > 0 && (
                                  <Badge variant="destructive" className="text-xs ml-1">
                                    {thread.unreadCount}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground truncate mt-0.5">
                                {thread.lastMessage}
                              </p>
                              <div className="flex items-center gap-1 mt-1">
                                <Clock className="h-3 w-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground">
                                  {formatDistanceToNow(new Date(thread.lastMessageAt), { addSuffix: true, locale })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Chat Panel */}
          <Card className="lg:col-span-2 flex flex-col">
            {selectedThread && selectedThreadData ? (
              <>
                <CardHeader className="pb-2 border-b">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${platformConfig[selectedThreadData.platform]?.bgColor || "bg-muted"}`}>
                      {(() => {
                        const Icon = platformConfig[selectedThreadData.platform]?.icon || User;
                        return <Icon className={`h-4 w-4 ${platformConfig[selectedThreadData.platform]?.color || ""}`} />;
                      })()}
                    </div>
                    <div>
                      <CardTitle className="text-base">@{selectedThreadData.senderUsername}</CardTitle>
                      <p className="text-xs text-muted-foreground capitalize">{selectedThreadData.platform}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-3">
                      {threadMessages?.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex ${msg.direction === "outbound" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[75%] p-3 rounded-lg text-sm ${
                              msg.direction === "outbound"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted"
                            }`}
                          >
                            {msg.direction === "outbound" && (
                              <div className="flex items-center gap-1 mb-1 opacity-70">
                                <Bot className="h-3 w-3" />
                                <span className="text-xs">AI</span>
                              </div>
                            )}
                            <p>{msg.message_text}</p>
                            <p className="text-xs opacity-60 mt-1">
                              {formatDistanceToNow(new Date(msg.created_at), { addSuffix: true, locale })}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  {/* Reply Input */}
                  <div className="p-4 border-t">
                    <div className="flex gap-2">
                      <Input
                        placeholder={isPtBr ? "Digite sua resposta..." : "Type your reply..."}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendReply()}
                        disabled={sendReply.isPending}
                      />
                      <Button
                        onClick={handleSendReply}
                        disabled={!replyText.trim() || sendReply.isPending}
                        size="icon"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="h-16 w-16 mb-4 opacity-20" />
                <p className="text-lg font-medium">
                  {isPtBr ? "Selecione uma conversa" : "Select a conversation"}
                </p>
                <p className="text-sm">
                  {isPtBr ? "Escolha uma conversa à esquerda para ver as mensagens" : "Choose a conversation on the left to view messages"}
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
