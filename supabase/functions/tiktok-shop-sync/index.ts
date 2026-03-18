import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    const { influencerId, syncType } = await req.json();

    if (!influencerId) {
      return new Response(JSON.stringify({ error: "Missing influencerId" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get TikTok connection
    const { data: connection } = await supabase
      .from("platform_connections")
      .select("*")
      .eq("influencer_id", influencerId)
      .eq("platform", "tiktok")
      .eq("is_connected", true)
      .single();

    if (!connection) {
      return new Response(JSON.stringify({ error: "No active TikTok connection" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const shopAccessToken = connection.access_token;
    const results: any = { products: 0, orders: 0 };

    // Sync products
    if (!syncType || syncType === "products" || syncType === "all") {
      try {
        const productsResponse = await fetch(
          "https://open.tiktokapis.com/v2/product/search/",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${shopAccessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              page_size: 50,
              page_number: 1,
            }),
          }
        );

        const productsData = await productsResponse.json();
        const products = productsData.data?.products || [];

        for (const product of products) {
          await supabase.from("tiktok_shop_products").upsert(
            {
              influencer_id: influencerId,
              tiktok_product_id: product.id || product.product_id,
              title: product.title || product.name,
              description: product.description || "",
              status: product.status || "active",
              price_amount: product.price?.amount || product.sale_price || 0,
              price_currency: product.price?.currency || "BRL",
              image_url: product.images?.[0]?.url || product.main_image_url || "",
              category: product.category?.name || "",
              inventory_count: product.inventory?.quantity || 0,
              product_url: product.product_url || "",
              metadata: product,
              synced_at: new Date().toISOString(),
            },
            { onConflict: "influencer_id,tiktok_product_id" }
          );
        }

        results.products = products.length;
        console.log(`[TikTok Shop] Synced ${products.length} products`);
      } catch (e) {
        console.error("[TikTok Shop] Products sync error:", e);
        results.productsError = String(e);
      }
    }

    // Sync orders
    if (!syncType || syncType === "orders" || syncType === "all") {
      try {
        const ordersResponse = await fetch(
          "https://open.tiktokapis.com/v2/order/search/",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${shopAccessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              page_size: 50,
              page_number: 1,
              sort_by: "create_time",
              sort_type: "DESC",
            }),
          }
        );

        const ordersData = await ordersResponse.json();
        const orders = ordersData.data?.orders || [];

        for (const order of orders) {
          await supabase.from("tiktok_shop_orders").upsert(
            {
              influencer_id: influencerId,
              tiktok_order_id: order.id || order.order_id,
              status: order.status || "pending",
              total_amount: order.total_amount || order.payment?.total || 0,
              currency: order.currency || "BRL",
              buyer_username: order.buyer?.username || order.buyer_nickname || "",
              buyer_message: order.buyer_message || "",
              items: order.items || order.line_items || [],
              shipping_info: order.shipping || {},
              payment_info: order.payment || {},
              order_created_at: order.create_time
                ? new Date(order.create_time * 1000).toISOString()
                : new Date().toISOString(),
              synced_at: new Date().toISOString(),
            },
            { onConflict: "influencer_id,tiktok_order_id" }
          );
        }

        results.orders = orders.length;
        console.log(`[TikTok Shop] Synced ${orders.length} orders`);
      } catch (e) {
        console.error("[TikTok Shop] Orders sync error:", e);
        results.ordersError = String(e);
      }
    }

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ShopSync",
      message: `[TikTok Shop] Synced ${results.products} products and ${results.orders} orders`,
      payload: { ...results, platform: "tiktok" },
    });

    return new Response(JSON.stringify({ success: true, ...results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[TikTok Shop] Error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
