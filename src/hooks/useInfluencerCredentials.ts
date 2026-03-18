import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { differenceInYears } from "date-fns";

export interface InfluencerCredentials {
  id: string;
  influencer_id: string;
  birth_date: string | null;
  birth_date_source: string | null;
  birthday_post_last_year: number | null;
  birthday_timezone: string | null;
  gmail_email: string | null;
  gmail_password_encrypted: string | null;
  instagram_username: string | null;
  instagram_password_encrypted: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// Calculate age from birth date
export const calculateAge = (birthDate: string | null): number | null => {
  if (!birthDate) return null;
  return differenceInYears(new Date(), new Date(birthDate));
};

// Generate a random birth date for age between minAge and maxAge
const generateRandomBirthDate = (minAge: number = 22, maxAge: number = 38): string => {
  const today = new Date();
  const currentYear = today.getFullYear();
  
  // Random age within range
  const age = Math.floor(Math.random() * (maxAge - minAge + 1)) + minAge;
  const birthYear = currentYear - age;
  
  // Random month and day
  const month = Math.floor(Math.random() * 12);
  const maxDay = new Date(birthYear, month + 1, 0).getDate();
  const day = Math.floor(Math.random() * maxDay) + 1;
  
  const birthDate = new Date(birthYear, month, day);
  return birthDate.toISOString().split('T')[0];
};

// Simple encryption/decryption for client-side (in production, use server-side encryption)
const ENCRYPTION_KEY = "lovable-vault-2024";

const encrypt = (text: string): string => {
  if (!text) return "";
  // Simple XOR encryption with base64 encoding
  const encoded = btoa(
    text
      .split("")
      .map((char, i) =>
        String.fromCharCode(char.charCodeAt(0) ^ ENCRYPTION_KEY.charCodeAt(i % ENCRYPTION_KEY.length))
      )
      .join("")
  );
  return encoded;
};

const decrypt = (encoded: string): string => {
  if (!encoded) return "";
  try {
    const decoded = atob(encoded);
    return decoded
      .split("")
      .map((char, i) =>
        String.fromCharCode(char.charCodeAt(0) ^ ENCRYPTION_KEY.charCodeAt(i % ENCRYPTION_KEY.length))
      )
      .join("");
  } catch {
    return "";
  }
};

export const useInfluencerCredentials = (influencerId: string) => {
  return useQuery({
    queryKey: ["influencer-credentials", influencerId],
    queryFn: async () => {
      let { data, error } = await supabase
        .from("influencer_credentials")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      
      // If no credentials exist, auto-create with generated birth_date
      if (!data) {
        const newBirthDate = generateRandomBirthDate();
        const { data: newCreds, error: createError } = await supabase
          .from("influencer_credentials")
          .insert({
            influencer_id: influencerId,
            birth_date: newBirthDate,
            birth_date_source: "auto",
          })
          .select()
          .single();

        if (createError) {
          console.error("Failed to auto-create credentials:", createError);
        } else {
          data = newCreds;
          console.log(`🎲 Auto-generated birth_date: ${newBirthDate}`);
          
          // Log activity
          await supabase.from("activity_logs").insert({
            influencer_id: influencerId,
            event_type: "CredentialsCreated",
            message: `Auto-generated birth date: ${newBirthDate}`,
            payload: { birth_date: newBirthDate, source: "auto" },
          });
        }
      } 
      // If credentials exist but birth_date is empty, auto-fill it
      else if (!data.birth_date) {
        const newBirthDate = generateRandomBirthDate();
        const { data: updatedCreds, error: updateError } = await supabase
          .from("influencer_credentials")
          .update({
            birth_date: newBirthDate,
            birth_date_source: "auto",
          })
          .eq("influencer_id", influencerId)
          .select()
          .single();

        if (updateError) {
          console.error("Failed to auto-fill birth_date:", updateError);
        } else {
          data = updatedCreds;
          console.log(`🎲 Auto-filled missing birth_date: ${newBirthDate}`);
        }
      }
      
      // Log view event
      if (data) {
        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "CredentialsViewed",
          message: "Credentials vault accessed",
          payload: { timestamp: new Date().toISOString() },
        });
      }
      
      return data as InfluencerCredentials | null;
    },
    enabled: !!influencerId,
  });
};

export const useSaveCredentials = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      data,
    }: {
      influencerId: string;
      data: {
        birth_date?: string | null;
        birth_date_source?: string;
        gmail_email?: string;
        gmail_password?: string;
        instagram_username?: string;
        instagram_password?: string;
        notes?: string;
      };
    }) => {
      // Encrypt passwords before saving
      const encryptedData: any = {
        influencer_id: influencerId,
        birth_date: data.birth_date || null,
        gmail_email: data.gmail_email || null,
        gmail_password_encrypted: data.gmail_password ? encrypt(data.gmail_password) : null,
        instagram_username: data.instagram_username || null,
        instagram_password_encrypted: data.instagram_password ? encrypt(data.instagram_password) : null,
        notes: data.notes || null,
      };
      
      // Only add birth_date_source if provided
      if (data.birth_date_source) {
        encryptedData.birth_date_source = data.birth_date_source;
      }

      // Check if credentials already exist
      const { data: existing } = await supabase
        .from("influencer_credentials")
        .select("id")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      let result;
      let eventType: "CredentialsCreated" | "CredentialsUpdated";

      if (existing) {
        // Update existing
        const { data: updated, error } = await supabase
          .from("influencer_credentials")
          .update(encryptedData)
          .eq("influencer_id", influencerId)
          .select()
          .single();

        if (error) throw error;
        result = updated;
        eventType = "CredentialsUpdated";
      } else {
        // Insert new
        const { data: inserted, error } = await supabase
          .from("influencer_credentials")
          .insert(encryptedData)
          .select()
          .single();

        if (error) throw error;
        result = inserted;
        eventType = "CredentialsCreated";
      }

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: eventType,
        message: eventType === "CredentialsCreated" ? "Credentials vault created" : "Credentials vault updated",
        payload: { timestamp: new Date().toISOString() },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-credentials", variables.influencerId] });
      toast.success("Credenciais salvas com sucesso");
    },
    onError: (error) => {
      console.error("Error saving credentials:", error);
      toast.error("Erro ao salvar credenciais");
    },
  });
};

export const decryptPassword = decrypt;
