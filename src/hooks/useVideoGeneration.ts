import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface GenerateScriptParams {
  content_item_id?: string;
  source_text?: string;
  target_seconds: number;
  objective?: string;
  influencer_id: string;
  briefing?: string;
}

interface GenerateScriptResult {
  success: boolean;
  script_text: string;
  estimated_duration_seconds: number;
  char_count: number;
  source: string;
  error?: string;
}

interface GenerateVideoParams {
  content_item_id?: string;
  influencer_id: string;
  image_url: string;
  script_text?: string;
  audio_url?: string; // Custom uploaded audio URL
  allow_fallback_voice?: boolean;
  source_flow: "CONTENT_TO_VIDEO" | "CAMPAIGN_TO_VIDEO";
  use_expressive_motion?: boolean;
  resolution?: "720" | "1080";
  heygen_voice_id?: string; // HeyGen native TTS
  heygen_voice_speed?: number;
}

interface GenerateVideoResult {
  success: boolean;
  jobId?: string;
  videoUrl?: string;
  mode?: string;
  error?: string;
  errorCode?: string;
  voiceResolution?: {
    mode: string;
    voice_id: string | null;
    voice_name: string | null;
    reason: string;
  };
}

export function useGenerateVideoScript() {
  return useMutation<GenerateScriptResult, Error, GenerateScriptParams>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke("generate-video-script", {
        body: params,
      });
      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || "Script generation failed");
      return data;
    },
    onError: (error) => {
      toast.error(`Erro ao gerar script: ${error.message}`);
    },
  });
}

export function useGenerateVideo() {
  const queryClient = useQueryClient();

  return useMutation<GenerateVideoResult, Error, GenerateVideoParams>({
    mutationFn: async (params) => {
      // Create a NEW content_item for the video (separate card from the source image)
      let videoContentItemId = params.content_item_id;

      if (params.content_item_id) {
        // Fetch source content item to copy metadata
        const { data: sourceItem } = await supabase
          .from("content_items")
          .select("influencer_id, topic, hook_a, hook_b, caption_v1, caption_v2, caption_v3, cta, hashtags, day_key, language, campaign_id, platform_targets, media_prompt")
          .eq("id", params.content_item_id)
          .single();

        if (sourceItem) {
          const { data: newItem, error: insertError } = await supabase
            .from("content_items")
            .insert({
              influencer_id: sourceItem.influencer_id,
              type: "FeedPost" as any,
              format: "ReelVideo",
              format_type: "ReelVideo",
              topic: sourceItem.topic,
              hook_a: sourceItem.hook_a,
              hook_b: sourceItem.hook_b,
              caption_v1: sourceItem.caption_v1,
              caption_v2: sourceItem.caption_v2,
              caption_v3: sourceItem.caption_v3,
              cta: sourceItem.cta,
              hashtags: sourceItem.hashtags,
              day_key: sourceItem.day_key,
              language: sourceItem.language,
              campaign_id: sourceItem.campaign_id,
              platform_targets: sourceItem.platform_targets,
              media_prompt: sourceItem.media_prompt,
              parent_content_id: params.content_item_id,
              visual_asset_url: params.image_url,
              visual_status: "VisualGenerated",
              video_script_text: params.script_text || null,
              video_status: "Generating",
              video_error: null,
              status: "Draft" as any,
              content_source: "talking_head",
            })
            .select("id")
            .single();

          if (insertError) throw new Error(`Erro ao criar card de vídeo: ${insertError.message}`);
          if (newItem) {
            videoContentItemId = newItem.id;
          }
        } else {
          // Source content item not found (e.g., campaign asset ID)
          // Create minimal video content item
          const { data: newItem, error: insertError } = await supabase
            .from("content_items")
            .insert({
              influencer_id: params.influencer_id,
              type: "FeedPost" as any,
              format: "ReelVideo",
              format_type: "ReelVideo",
              visual_asset_url: params.image_url,
              visual_status: "VisualGenerated",
              video_script_text: params.script_text || null,
              video_status: "Generating",
              video_error: null,
              status: "Draft" as any,
              content_source: "talking_head",
            })
            .select("id")
            .single();

          if (insertError) throw new Error(`Erro ao criar card de vídeo: ${insertError.message}`);
          if (newItem) {
            videoContentItemId = newItem.id;
          }
        }
      }

      const { data, error } = await supabase.functions.invoke("heygen-generate-reel", {
        body: {
          influencer_id: params.influencer_id,
          image_url: params.image_url,
          script_text: params.script_text,
          audio_url: params.audio_url,
          content_item_id: videoContentItemId,
          allow_fallback_voice: params.allow_fallback_voice ?? false,
          mode: "AUTO",
          use_expressive_motion: params.use_expressive_motion ?? true,
          resolution: params.resolution ?? "1080",
          heygen_voice_id: params.heygen_voice_id,
          heygen_voice_speed: params.heygen_voice_speed,
        },
      });

      // Edge function returns 422 for known errors (NSFW, voice not configured)
      // supabase.functions.invoke puts the parsed body in data even on non-2xx
      if (data && typeof data === 'object' && 'errorCode' in data) {
        return data;
      }

      // On non-2xx, data may be null — try to parse the error context
      if (error) {
        // FunctionsHttpError contains the response in context
        try {
          const errContext = (error as any).context;
          if (errContext && typeof errContext.json === 'function') {
            const errBody = await errContext.json();
            if (errBody && errBody.errorCode) {
              return errBody;
            }
          }
        } catch {
          // ignore parse errors
        }
        throw new Error(error.message);
      }
      return data;
    },
    onSuccess: (data) => {
      if (data.success) {
        toast.success("Vídeo enviado para geração! Acompanhe o status na fábrica de conteúdo.");
      } else if (data.errorCode === "VOICE_NOT_CONFIGURED") {
        toast.error("Influencer sem voz ativa. Configure uma voz para gerar vídeos.");
      } else if (data.errorCode === "NSFW_REJECTED") {
        toast.error("Imagem rejeitada pelo filtro de conteúdo do HeyGen. Use outra imagem para gerar o vídeo.");
      } else {
        toast.error(`Erro: ${data.error || "Falha na geração"}`);
      }
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      queryClient.invalidateQueries({ queryKey: ["heygen-jobs"] });
    },
    onError: (error) => {
      toast.error(`Erro ao gerar vídeo: ${error.message}`);
    },
  });
}
