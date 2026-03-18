import { useState, useCallback, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, MessageSquare, FileText, Mic, CheckCircle, XCircle, Layers, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const SECTIONS = [
  { title: "Identidade", range: [0, 5] },
  { title: "Estilo de Vida", range: [5, 10] },
  { title: "Rotina", range: [10, 15] },
  { title: "Relacionamentos", range: [15, 19] },
  { title: "Profissão e Conteúdo", range: [19, 23] },
  { title: "Marcas e Parcerias", range: [23, 26] },
  { title: "Lugares e Experiências", range: [26, 28] },
  { title: "Personalidade Digital", range: [28, 30] },
];

interface ImportLifeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  influencerId: string;
  influencerName: string;
  onComplete: () => void;
  hasExistingPersona?: boolean;
}

export function ImportLifeModal({ open, onOpenChange, influencerId, influencerName, onComplete, hasExistingPersona }: ImportLifeModalProps) {
  const [mode, setMode] = useState<"interview" | "paste" | "audio">("interview");
  const [mergeMode, setMergeMode] = useState<"merge" | "replace">("merge");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [expandedQuestion, setExpandedQuestion] = useState<number | null>(null);
  const [rawText, setRawText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [transcribing, setTranscribing] = useState(false);

  const loadQuestions = useCallback(async () => {
    if (questions.length > 0) return;
    setLoadingQuestions(true);
    try {
      const { data, error } = await supabase.functions.invoke("process-influencer-interview", {
        body: { influencer_id: influencerId, action: "get_questions" },
      });
      if (error) throw error;
      setQuestions(data.questions || []);
      setExpandedQuestion(0);
    } catch (e) {
      toast.error("Erro ao carregar perguntas");
    } finally {
      setLoadingQuestions(false);
    }
  }, [influencerId, questions.length]);

  useEffect(() => {
    if (open && mode === "interview") {
      loadQuestions();
    }
  }, [open, mode, loadQuestions]);

  const handleQuestionClick = (idx: number) => {
    setExpandedQuestion(prev => prev === idx ? null : idx);
  };

  const handleAnswerChange = (idx: number, value: string) => {
    setAnswers(prev => ({ ...prev, [String(idx)]: value }));
  };

  const handleProcess = async (text?: string) => {
    setProcessing(true);
    try {
      const body: Record<string, unknown> = {
        influencer_id: influencerId,
        action: "process",
        merge_mode: hasExistingPersona ? mergeMode : "replace",
      };

      if (mode === "interview") {
        body.answers = answers;
      } else {
        body.raw_text = text || rawText;
      }

      const { data, error } = await supabase.functions.invoke("process-influencer-interview", { body });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success("Vida do influencer importada com sucesso! 🎉");
      onComplete();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message || "Erro ao processar entrevista");
    } finally {
      setProcessing(false);
    }
  };

  const handleTranscribeAudio = async () => {
    if (!audioFile) return;
    setTranscribing(true);
    try {
      const formData = new FormData();
      formData.append("audio", audioFile);

      const { data, error } = await supabase.functions.invoke("elevenlabs-transcribe", {
        body: formData,
      });

      if (error) throw error;
      const transcription = data?.text || "";
      if (!transcription) throw new Error("Transcrição vazia");

      setRawText(transcription);
      toast.success("Áudio transcrito! Processando persona...");
      await handleProcess(transcription);
    } catch (e: any) {
      toast.error(e.message || "Erro na transcrição");
    } finally {
      setTranscribing(false);
    }
  };

  const answeredCount = Object.keys(answers).filter(k => answers[k]?.trim()).length;

  // Find section title for a question index
  const getSectionForIndex = (idx: number) => {
    return SECTIONS.find(s => idx >= s.range[0] && idx < s.range[1]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-lg">🧬 Importar Vida — {influencerName}</DialogTitle>
          <DialogDescription>
            Preencha a entrevista, cole um texto ou envie áudio para criar a persona expandida.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(v) => {
          setMode(v as any);
          if (v === "interview") loadQuestions();
        }}>
          <TabsList className="w-full">
            <TabsTrigger value="interview" className="flex-1 gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" />
              Entrevista
            </TabsTrigger>
            <TabsTrigger value="paste" className="flex-1 gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Colar Texto
            </TabsTrigger>
            <TabsTrigger value="audio" className="flex-1 gap-1.5">
              <Mic className="h-3.5 w-3.5" />
              Áudio
            </TabsTrigger>
          </TabsList>

          {/* ENTREVISTA GUIADA — ACCORDION */}
          <TabsContent value="interview" className="flex-1 overflow-hidden">
            {loadingQuestions ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3">
                {/* Progress */}
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{answeredCount}/{questions.length} respondidas</span>
                  <span className="flex items-center gap-1.5">
                    <span className="flex items-center gap-0.5">
                      <CheckCircle className="h-3 w-3 text-emerald-500" /> respondida
                    </span>
                    <span className="flex items-center gap-0.5">
                      <XCircle className="h-3 w-3 text-destructive" /> pendente
                    </span>
                  </span>
                </div>

                <ScrollArea className="h-[400px] pr-2">
                  <div className="space-y-1">
                    {questions.map((q, idx) => {
                      const isAnswered = !!answers[String(idx)]?.trim();
                      const isExpanded = expandedQuestion === idx;
                      const section = getSectionForIndex(idx);
                      const isFirstInSection = section && idx === section.range[0];

                      return (
                        <div key={idx}>
                          {isFirstInSection && (
                            <div className="pt-3 pb-1 first:pt-0">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary/70">
                                {section.title}
                              </p>
                            </div>
                          )}

                          <div
                            onClick={() => handleQuestionClick(idx)}
                            className={`rounded-lg border cursor-pointer transition-all duration-200 ${
                              isExpanded
                                ? "border-primary/30 bg-primary/5"
                                : "border-transparent hover:bg-muted/30"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 px-3 py-2">
                              {isAnswered ? (
                                <CheckCircle className="h-4 w-4 shrink-0 text-emerald-500" />
                              ) : (
                                <XCircle className="h-4 w-4 shrink-0 text-destructive/70" />
                              )}
                              <span className="text-sm flex-1">
                                <span className="text-muted-foreground mr-1">{idx + 1}.</span>
                                {q}
                              </span>
                            </div>

                            {isExpanded && (
                              <div className="px-3 pb-3 pl-9" onClick={(e) => e.stopPropagation()}>
                                <Textarea
                                  autoFocus
                                  value={answers[String(idx)] || ""}
                                  onChange={(e) => handleAnswerChange(idx, e.target.value)}
                                  placeholder="Sua resposta..."
                                  rows={2}
                                  className="resize-none text-sm"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>

                {/* Merge Mode Selector */}
                {hasExistingPersona && <MergeModeSelector mergeMode={mergeMode} setMergeMode={setMergeMode} />}

                {/* Submit */}
                <div className="pt-2 border-t">
                  <Button
                    className="w-full"
                    onClick={() => handleProcess()}
                    disabled={processing || answeredCount === 0}
                  >
                    {processing ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processando com IA...</>
                    ) : (
                      <><CheckCircle className="h-4 w-4 mr-2" /> {mergeMode === "merge" && hasExistingPersona ? "Incrementar" : "Gerar"} Persona ({answeredCount}/{questions.length})</>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          {/* COLAR TEXTO */}
          <TabsContent value="paste" className="space-y-4">
            <div className="space-y-2">
              <Label>Cole abaixo o texto da entrevista, biografia ou qualquer contexto sobre o influencer:</Label>
              <Textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Cole aqui o texto da entrevista, transcrição, ou qualquer informação sobre a vida do influencer..."
                rows={12}
                className="resize-none"
              />
            </div>
            {hasExistingPersona && <MergeModeSelector mergeMode={mergeMode} setMergeMode={setMergeMode} />}
            <Button
              className="w-full"
              onClick={() => handleProcess()}
              disabled={processing || !rawText.trim()}
            >
              {processing ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processando com IA...</>
              ) : (
                <><CheckCircle className="h-4 w-4 mr-2" /> {mergeMode === "merge" && hasExistingPersona ? "Incrementar" : "Processar e Gerar"} Persona</>
              )}
            </Button>
          </TabsContent>

          {/* UPLOAD ÁUDIO */}
          <TabsContent value="audio" className="space-y-4">
            <div className="space-y-3">
              <Label>Envie um arquivo de áudio com a entrevista do influencer:</Label>
              <Input
                type="file"
                accept="audio/*"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              />
              {audioFile && (
                <p className="text-sm text-muted-foreground">
                  Arquivo: {audioFile.name} ({(audioFile.size / 1024 / 1024).toFixed(1)} MB)
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                O áudio será transcrito automaticamente e usado para gerar a persona expandida.
              </p>
            </div>
            {hasExistingPersona && <MergeModeSelector mergeMode={mergeMode} setMergeMode={setMergeMode} />}
            <Button
              className="w-full"
              onClick={handleTranscribeAudio}
              disabled={transcribing || processing || !audioFile}
            >
              {transcribing || processing ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {transcribing ? "Transcrevendo..." : "Processando..."}</>
              ) : (
                <><Mic className="h-4 w-4 mr-2" /> {mergeMode === "merge" && hasExistingPersona ? "Incrementar" : "Transcrever e Gerar"} Persona</>
              )}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ─── Merge Mode Selector ──────────────────────────────
function MergeModeSelector({ mergeMode, setMergeMode }: { mergeMode: "merge" | "replace"; setMergeMode: (v: "merge" | "replace") => void }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Persona existente detectada — como deseja processar?</p>
      <RadioGroup value={mergeMode} onValueChange={(v) => setMergeMode(v as "merge" | "replace")} className="flex gap-4">
        <div className="flex items-center gap-2">
          <RadioGroupItem value="merge" id="merge" />
          <Label htmlFor="merge" className="flex items-center gap-1.5 text-sm cursor-pointer">
            <Layers className="h-3.5 w-3.5 text-primary" />
            Incrementar
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="replace" id="replace" />
          <Label htmlFor="replace" className="flex items-center gap-1.5 text-sm cursor-pointer">
            <RefreshCw className="h-3.5 w-3.5 text-destructive" />
            Substituir tudo
          </Label>
        </div>
      </RadioGroup>
      <p className="text-[11px] text-muted-foreground">
        {mergeMode === "merge"
          ? "Novas informações serão combinadas com a persona atual, sem perder dados existentes."
          : "A persona atual será completamente substituída pelos novos dados."}
      </p>
    </div>
  );
}
