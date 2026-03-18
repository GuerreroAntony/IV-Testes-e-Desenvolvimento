import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Settings {
  id: string;
  platform_language: string;
  default_influencer_language: string;
  auto_generate_content: boolean;
  auto_generate_visual: boolean;
  auto_schedule_posts: boolean;
  auto_approve_all: boolean;
  visual_provider_default: string;
  max_visual_jobs_per_run: number;
  // Economy mode settings
  economy_mode: boolean;
  max_caption_chars_short: number;
  max_caption_chars_medium: number;
  max_caption_chars_long: number;
  story_screen_chars: number;
  reel_script_chars: number;
  enable_video_generation: boolean;
  default_visual_mix_profile: string;
  // Automation control settings
  automation_enabled: boolean;
  content_factory_enabled: boolean;
  visual_factory_enabled: boolean;
  scheduler_enabled: boolean;
  auto_execution_enabled: boolean;
  execution_mode: string;
  n8n_integration_enabled: boolean;
  n8n_webhook_url: string | null;
  pause_reason: string | null;
  paused_at: string | null;
  created_at: string;
  updated_at: string;
  // B2C Sandbox Mode
  b2c_sandbox_mode: boolean;
  // B2C Credits
  b2c_credits_balance: number;
  b2c_credits_used: number;
  // Simulated Metrics
  sim_metrics_enabled: boolean;
  sim_metrics_speed: 'demo' | 'normal';
  // Video + Voice Pipeline Settings
  runway_enabled: boolean;
  video_generation_enabled: boolean;
  default_video_duration_seconds: number;
  video_daily_cap_per_influencer: number;
  elevenlabs_enabled: boolean;
  video_merge_enabled: boolean;
  // Video Execution Mode
  video_execution_mode: 'narration_only' | 'talking_head_only' | 'mixed_auto';
  talking_head_similarity_min: number;
  // Instagram limits
  max_instagram_posts_per_hour: number;
  // Content Audit Mode
  content_audit_mode: boolean;
  // Identity Similarity System
  identity_audit_enabled: boolean;
  identity_guardrails_enabled: boolean;
}

export const useSettings = () => {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("settings")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      
      // If no settings exist, create default
      if (!data) {
        const { data: newData, error: insertError } = await supabase
          .from("settings")
          .insert({ 
            platform_language: "pt-BR", 
            default_influencer_language: "pt-BR",
            auto_generate_content: true,
            auto_generate_visual: true,
            auto_schedule_posts: true,
            auto_approve_all: true,
            visual_provider_default: "LovableAI",
            max_visual_jobs_per_run: 10
          })
          .select()
          .single();
        
        if (insertError) throw insertError;
        return newData as Settings;
      }
      
      return data as Settings;
    },
  });
};

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: Partial<Settings>) => {
      // Get current settings id
      const { data: current } = await supabase
        .from("settings")
        .select("id")
        .limit(1)
        .single();

      if (!current) throw new Error("No settings found");

      const { data, error } = await supabase
        .from("settings")
        .update(updates)
        .eq("id", current.id)
        .select()
        .single();

      if (error) throw error;

      // Log the change
      await supabase.from("activity_logs").insert({
        event_type: "SettingsChanged" as any, // Will need to add this to enum
        message: "Platform language settings updated",
        payload: updates,
      });

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Settings saved successfully");
    },
    onError: (error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
};

// Helper to resolve language for an influencer
export const resolveInfluencerLanguage = (
  influencerLanguage: string | null | undefined,
  defaultLanguage: string
): string => {
  return influencerLanguage || defaultLanguage || "pt-BR";
};
