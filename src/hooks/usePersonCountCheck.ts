import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface PersonCountResult {
  person_count: number | null;
  suitable_for_talking_head: boolean | null;
}

export function usePersonCountCheck() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<PersonCountResult | null>(null);

  const analyze = async (imageUrl: string): Promise<PersonCountResult> => {
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-person-count", {
        body: { image_url: imageUrl },
      });

      if (error) throw error;

      const res: PersonCountResult = {
        person_count: data?.person_count ?? null,
        suitable_for_talking_head: data?.suitable_for_talking_head ?? null,
      };
      setResult(res);
      return res;
    } catch (err) {
      console.error("Person count analysis failed:", err);
      // On failure, BLOCK generation — safety-first approach
      const fallback: PersonCountResult = { person_count: null, suitable_for_talking_head: false };
      setResult(fallback);
      return fallback;
    } finally {
      setIsAnalyzing(false);
    }
  };

  const reset = () => setResult(null);

  return { analyze, isAnalyzing, result, reset };
}
