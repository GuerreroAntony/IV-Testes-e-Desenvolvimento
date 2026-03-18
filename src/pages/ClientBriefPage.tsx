import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import {
  useClientBrief,
  useCreateBrief,
  useSaveBriefDraft,
  useSubmitBrief,
  DEFAULT_BRIEF_QUESTIONS,
  type BriefQuestion,
} from "@/hooks/useClientBriefs";
import { ArrowLeft, Save, Send, FileText, CheckCircle2, Loader2 } from "lucide-react";

export default function ClientBriefPage() {
  const navigate = useNavigate();
  const { brandClient, isLoading: authLoading } = useBrandClientAuth();
  const { data: brief, isLoading: briefLoading } = useClientBrief(brandClient?.id);
  const createBrief = useCreateBrief();
  const saveDraft = useSaveBriefDraft();
  const submitBrief = useSubmitBrief();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [initialized, setInitialized] = useState(false);

  // Initialize answers from existing brief or create new one
  useEffect(() => {
    if (briefLoading || authLoading || initialized) return;

    if (brief) {
      setAnswers((brief.answers_json as Record<string, string>) || {});
      setInitialized(true);
    } else if (brandClient?.id) {
      // Create a new brief with default questions
      createBrief.mutate(
        { brand_client_id: brandClient.id, questions_json: DEFAULT_BRIEF_QUESTIONS },
        { onSuccess: () => setInitialized(true) }
      );
    }
  }, [brief, briefLoading, authLoading, brandClient?.id, initialized]);

  const questions: BriefQuestion[] =
    (brief?.questions_json as unknown as BriefQuestion[]) || DEFAULT_BRIEF_QUESTIONS;

  const isSubmitted = brief?.status === "submitted" || brief?.status === "approved";
  const [isEditing, setIsEditing] = useState(false);
  const editable = !isSubmitted || isEditing;

  const handleChange = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleMultiSelectToggle = (questionId: string, option: string) => {
    setAnswers((prev) => {
      const current = prev[questionId] ? prev[questionId].split(",").filter(Boolean) : [];
      const updated = current.includes(option)
        ? current.filter((o) => o !== option)
        : [...current, option];
      return { ...prev, [questionId]: updated.join(",") };
    });
  };

  const handleSaveDraft = () => {
    if (!brief) return;
    saveDraft.mutate({ id: brief.id, brand_client_id: brief.brand_client_id, answers_json: answers });
  };

  const handleSubmit = () => {
    if (!brief) return;
    // Validate required fields
    const missing = questions.filter((q) => q.required && !answers[q.id]?.trim());
    if (missing.length > 0) {
      toast.error(`Preencha os campos obrigatórios: ${missing.map((q) => q.label).join(", ")}`);
      return;
    }
    submitBrief.mutate({ id: brief.id, brand_client_id: brief.brand_client_id, answers_json: answers });
  };

  const isLoading = authLoading || briefLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-3xl mx-auto py-8 px-4">
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />

      <main className="container max-w-3xl mx-auto py-8 px-4 space-y-6">
        {/* Status Banner */}
        {isSubmitted && !isEditing && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium text-primary">Briefing enviado</p>
                  <p className="text-sm text-muted-foreground">
                    Enviado em {brief?.submitted_at ? new Date(brief.submitted_at).toLocaleDateString("pt-BR") : "—"}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                <ArrowLeft className="h-4 w-4 mr-1" /> Editar Respostas
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Questions Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Questionário de Briefing
            </CardTitle>
            <CardDescription>
              {isSubmitted
                ? "Suas respostas foram enviadas. Aguarde o contato de nossa equipe."
                : "Preencha as informações abaixo para definirmos a melhor estratégia."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {questions.map((q) => (
              <div key={q.id} className="space-y-2">
                <div>
                  <Label className="flex items-center gap-1">
                    {q.label}
                    {q.required && <span className="text-destructive">*</span>}
                  </Label>
                  {q.type === "multi-select" && (
                    <span className="text-xs text-muted-foreground ml-1">selecione uma ou mais respostas</span>
                  )}
                </div>

                {q.type === "text" && (
                  <Input
                    value={answers[q.id] || ""}
                    onChange={(e) => handleChange(q.id, e.target.value)}
                    disabled={!editable}
                    placeholder="Sua resposta..."
                  />
                )}

                {q.type === "textarea" && (
                  <Textarea
                    value={answers[q.id] || ""}
                    onChange={(e) => handleChange(q.id, e.target.value)}
                    disabled={!editable}
                    placeholder="Sua resposta..."
                    rows={3}
                  />
                )}

                {q.type === "select" && (
                  <Select
                    value={answers[q.id] || ""}
                    onValueChange={(v) => handleChange(q.id, v)}
                    disabled={!editable}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {q.options?.map((opt) => (
                        <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {q.type === "multi-select" && (
                  <div className="space-y-2 pl-1">
                    {q.options?.map((opt) => {
                      const selected = (answers[q.id] || "").split(",").includes(opt);
                      return (
                        <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                          <Checkbox
                            checked={selected}
                            onCheckedChange={() => handleMultiSelectToggle(q.id, opt)}
                            disabled={!editable}
                          />
                          <span className="text-sm">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Action Buttons — always visible sticky footer */}
        {editable && (
          <div className="sticky bottom-0 bg-background/95 backdrop-blur-sm border-t py-4 -mx-4 px-4 flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={saveDraft.isPending || !brief}
            >
              {saveDraft.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
              Salvar Rascunho
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitBrief.isPending || !brief}
              size="lg"
            >
              {submitBrief.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
              Enviar Briefing
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
