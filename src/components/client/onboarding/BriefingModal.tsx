import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardList,
  CheckCircle2,
  Loader2,
  Save,
  Send,
  Pencil,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DEFAULT_BRIEF_QUESTIONS, type BriefQuestion } from "@/hooks/useClientBriefs";

interface BriefingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  briefing: any | null;
  brandClientId: string;
}

export function BriefingModal({ open, onOpenChange, briefing, brandClientId }: BriefingModalProps) {
  const queryClient = useQueryClient();
  const questions: BriefQuestion[] = briefing?.questions_json || DEFAULT_BRIEF_QUESTIONS;
  const isSubmitted = briefing?.status === "submitted";
  const [isEditing, setIsEditing] = useState(false);
  const editable = !isSubmitted || isEditing;

  // Track the briefing ID locally — covers both "prop already has it" and "we just created it"
  const [localBriefId, setLocalBriefId] = useState<string | null>(briefing?.id ?? null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [creating, setCreating] = useState(false);
  const createdRef = useRef(false);

  // Sync from prop when parent refetches
  useEffect(() => {
    if (briefing?.id) {
      setLocalBriefId(briefing.id);
    }
  }, [briefing?.id]);

  // Sync answers from prop
  useEffect(() => {
    if (briefing?.answers_json) {
      setAnswers(briefing.answers_json as Record<string, string>);
    }
  }, [briefing]);

  // Auto-create briefing when modal opens and none exists
  useEffect(() => {
    if (!open || localBriefId || briefing?.id || !brandClientId || createdRef.current) return;
    createdRef.current = true;
    setCreating(true);

    supabase
      .from("client_briefs")
      .insert({
        brand_client_id: brandClientId,
        questions_json: DEFAULT_BRIEF_QUESTIONS as any,
        status: "draft",
      })
      .select("id")
      .single()
      .then(({ data, error }) => {
        setCreating(false);
        if (error) {
          console.error("Failed to create briefing:", error);
          toast.error("Erro ao criar briefing");
          return;
        }
        if (data) {
          setLocalBriefId(data.id);
          // Invalidate both query keys so parent picks it up too
          queryClient.invalidateQueries({ queryKey: ["client-brief", brandClientId] });
          queryClient.invalidateQueries({ queryKey: ["onboarding-brief", brandClientId] });
        }
      });
  }, [open, localBriefId, briefing?.id, brandClientId, queryClient]);

  // Reset created ref when modal closes
  useEffect(() => {
    if (!open) {
      createdRef.current = false;
    }
  }, [open]);

  const briefId = localBriefId || briefing?.id;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["client-brief", brandClientId] });
    queryClient.invalidateQueries({ queryKey: ["onboarding-brief", brandClientId] });
  };

  const handleSave = async () => {
    if (!briefId) return;
    setSaving(true);
    const { error } = await supabase
      .from("client_briefs")
      .update({ answers_json: answers as any })
      .eq("id", briefId);
    setSaving(false);
    if (error) {
      toast.error(`Erro ao salvar: ${error.message}`);
    } else {
      toast.success("Rascunho salvo!");
      invalidateAll();
    }
  };

  const handleSubmit = async () => {
    if (!briefId) return;
    setSubmitting(true);
    const { error } = await supabase
      .from("client_briefs")
      .update({
        answers_json: answers as any,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      })
      .eq("id", briefId);
    setSubmitting(false);
    if (error) {
      toast.error(`Erro ao enviar: ${error.message}`);
    } else {
      toast.success("Briefing enviado com sucesso!");
      invalidateAll();
      onOpenChange(false);
    }
  };

  const updateAnswer = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const toggleMultiSelect = (questionId: string, option: string) => {
    setAnswers((prev) => {
      const current = prev[questionId] ? prev[questionId].split(",").filter(Boolean) : [];
      const updated = current.includes(option)
        ? current.filter((o) => o !== option)
        : [...current, option];
      return { ...prev, [questionId]: updated.join(",") };
    });
  };

  const allRequiredFilled = questions
    .filter((q) => q.required)
    .every((q) => answers[q.id]?.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            Briefing Estratégico
            {isSubmitted && (
              <Badge className="bg-primary/10 text-primary ml-2">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Enviado
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isSubmitted && !isEditing
              ? "Seu briefing foi enviado. Clique em editar para modificar suas respostas."
              : "Preencha o questionário para iniciar o setup do seu projeto."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto pr-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {creating ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-5 py-2">
              {questions.map((q) => (
                <div key={q.id} className="space-y-2">
                  <div>
                    <Label className="text-sm font-medium">
                      {q.label}
                      {q.required && <span className="text-destructive ml-1">*</span>}
                    </Label>
                    {q.type === "multi-select" && (
                      <span className="text-xs text-muted-foreground ml-2">selecione uma ou mais respostas</span>
                    )}
                  </div>

                  {!editable ? (
                    <div className="text-sm bg-muted rounded-lg px-3 py-2">
                      {answers[q.id] ? (
                        q.type === "multi-select" ? (
                          <div className="flex flex-wrap gap-1.5">
                            {answers[q.id].split(",").map((a) => (
                              <Badge key={a} variant="secondary" className="text-xs">{a}</Badge>
                            ))}
                          </div>
                        ) : (
                          <span>{answers[q.id]}</span>
                        )
                      ) : (
                        <span className="text-muted-foreground italic">Não respondido</span>
                      )}
                    </div>
                  ) : q.type === "textarea" ? (
                    <Textarea
                      value={answers[q.id] || ""}
                      onChange={(e) => updateAnswer(q.id, e.target.value)}
                      placeholder="Sua resposta..."
                      rows={3}
                    />
                  ) : q.type === "select" ? (
                    <Select
                      value={answers[q.id] || ""}
                      onValueChange={(v) => updateAnswer(q.id, v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        {q.options?.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : q.type === "multi-select" ? (
                    <div className="space-y-2 pl-1">
                      {q.options?.map((opt) => {
                        const selected = (answers[q.id] || "").split(",").includes(opt);
                        return (
                          <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                            <Checkbox
                              checked={selected}
                              onCheckedChange={() => toggleMultiSelect(q.id, opt)}
                            />
                            <span className="text-sm">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <Input
                      value={answers[q.id] || ""}
                      onChange={(e) => updateAnswer(q.id, e.target.value)}
                      placeholder="Sua resposta..."
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {isSubmitted && !isEditing ? (
          <div className="flex gap-2 pt-3 border-t shrink-0">
            <Button
              variant="outline"
              onClick={() => setIsEditing(true)}
              className="flex-1"
            >
              <Pencil className="h-4 w-4 mr-2" />
              Editar Respostas
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 pt-3 border-t shrink-0">
            <Button
              variant="outline"
              onClick={handleSave}
              disabled={saving || !briefId}
              className="flex-1"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Salvar Rascunho
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!allRequiredFilled || submitting || !briefId}
              className="flex-1"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Enviar Briefing
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
