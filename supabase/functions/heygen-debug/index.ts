/**
 * HEYGEN DEBUG
 * ============
 * 
 * Diagnóstico detalhado da API HeyGen - lista talking photos e verifica conta.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("HEYGEN_API_KEY");
    
    if (!apiKey) {
      return new Response(JSON.stringify({ 
        error: "HEYGEN_API_KEY not configured",
        apiKeyPrefix: null,
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Show first 8 chars of API key for debugging
    const apiKeyPrefix = apiKey.substring(0, 8) + "...";
    console.log("[heygen-debug] API Key prefix:", apiKeyPrefix);

    // 1. List talking photos
    console.log("[heygen-debug] Listing talking photos...");
    const listResponse = await fetch("https://api.heygen.com/v1/talking_photo.list", {
      method: "GET",
      headers: {
        "X-Api-Key": apiKey,
        "Accept": "application/json",
      },
    });

    const listText = await listResponse.text();
    console.log("[heygen-debug] List response status:", listResponse.status);
    
    let talkingPhotos: any[] = [];
    let listError: string | null = null;
    
    try {
      const listData = JSON.parse(listText);
      talkingPhotos = listData.data || [];
      console.log("[heygen-debug] Talking photos count:", talkingPhotos.length);
      
      // Log first 3 photos for debugging
      if (talkingPhotos.length > 0) {
        console.log("[heygen-debug] First 3 photos:", JSON.stringify(talkingPhotos.slice(0, 3), null, 2));
      }
    } catch {
      listError = `Failed to parse: ${listText.substring(0, 200)}`;
    }

    // 2. Get user info / credits
    console.log("[heygen-debug] Getting user info...");
    const userResponse = await fetch("https://api.heygen.com/v2/user/remaining_quota", {
      method: "GET",
      headers: {
        "X-Api-Key": apiKey,
        "Accept": "application/json",
      },
    });

    const userText = await userResponse.text();
    console.log("[heygen-debug] User response status:", userResponse.status);
    console.log("[heygen-debug] User response:", userText);

    let userInfo: any = null;
    try {
      userInfo = JSON.parse(userText);
    } catch {
      userInfo = { raw: userText.substring(0, 200) };
    }

    return new Response(JSON.stringify({
      apiKeyPrefix,
      talkingPhotosCount: talkingPhotos.length,
      talkingPhotosFirst3: talkingPhotos.slice(0, 3).map((p: any) => ({
        id: p.id,
        image_url: p.image_url?.substring(0, 100) + "...",
      })),
      listError,
      userInfo,
    }, null, 2), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("[heygen-debug] Error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
