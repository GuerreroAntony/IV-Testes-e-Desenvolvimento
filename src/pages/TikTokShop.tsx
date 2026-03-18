import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTikTokProducts, useTikTokOrders, useSyncTikTokShop } from "@/hooks/useTikTokShop";
import { useLanguage } from "@/contexts/LanguageContext";
import { ShoppingBag, Package, RefreshCw, TrendingUp, DollarSign, Clock, CheckCircle, Loader2 } from "lucide-react";

const statusColors: Record<string, string> = {
  active: "bg-green-500/10 text-green-600 border-green-500/30",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/30",
  shipped: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  completed: "bg-green-500/10 text-green-600 border-green-500/30",
  cancelled: "bg-red-500/10 text-red-600 border-red-500/30",
  inactive: "bg-gray-500/10 text-gray-600 border-gray-500/30",
};

export default function TikTokShop() {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";

  const { data: products, isLoading: loadingProducts } = useTikTokProducts();
  const { data: orders, isLoading: loadingOrders } = useTikTokOrders();
  const syncShop = useSyncTikTokShop();

  const totalProducts = products?.length || 0;
  const activeProducts = products?.filter((p) => p.status === "active").length || 0;
  const totalRevenue = orders?.reduce((sum, o) => sum + (o.total_amount || 0), 0) || 0;
  const pendingOrders = orders?.filter((o) => o.status === "pending").length || 0;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat(isPtBr ? "pt-BR" : "en-US", {
      style: "currency",
      currency: "BRL",
    }).format(value);

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShoppingBag className="h-6 w-6" />
              TikTok Shop
            </h1>
            <p className="text-muted-foreground">
              {isPtBr ? "Gerencie produtos e pedidos do TikTok Shop" : "Manage TikTok Shop products and orders"}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              // Sync all influencers — for now just trigger a generic sync
              if (products && products.length > 0) {
                syncShop.mutate({ influencerId: products[0].influencer_id });
              }
            }}
            disabled={syncShop.isPending}
          >
            {syncShop.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            {isPtBr ? "Sincronizar" : "Sync"}
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {isPtBr ? "Produtos Ativos" : "Active Products"}
              </CardTitle>
              <div className="p-2 rounded-full bg-green-500/10">
                <Package className="h-4 w-4 text-green-400" />
              </div>
            </CardHeader>
            <CardContent>
              {loadingProducts ? <Skeleton className="h-8 w-16" /> : (
                <>
                  <div className="text-2xl font-bold">{activeProducts}</div>
                  <p className="text-xs text-muted-foreground">{isPtBr ? `de ${totalProducts} total` : `of ${totalProducts} total`}</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {isPtBr ? "Receita Total" : "Total Revenue"}
              </CardTitle>
              <div className="p-2 rounded-full bg-purple-500/10">
                <DollarSign className="h-4 w-4 text-purple-400" />
              </div>
            </CardHeader>
            <CardContent>
              {loadingOrders ? <Skeleton className="h-8 w-24" /> : (
                <>
                  <div className="text-2xl font-bold">{formatCurrency(totalRevenue)}</div>
                  <p className="text-xs text-muted-foreground">{isPtBr ? "Todo o período" : "All time"}</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {isPtBr ? "Pedidos Pendentes" : "Pending Orders"}
              </CardTitle>
              <div className="p-2 rounded-full bg-yellow-500/10">
                <Clock className="h-4 w-4 text-yellow-400" />
              </div>
            </CardHeader>
            <CardContent>
              {loadingOrders ? <Skeleton className="h-8 w-16" /> : (
                <>
                  <div className="text-2xl font-bold">{pendingOrders}</div>
                  <p className="text-xs text-muted-foreground">{isPtBr ? "Aguardando ação" : "Awaiting action"}</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {isPtBr ? "Total de Pedidos" : "Total Orders"}
              </CardTitle>
              <div className="p-2 rounded-full bg-blue-500/10">
                <TrendingUp className="h-4 w-4 text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              {loadingOrders ? <Skeleton className="h-8 w-16" /> : (
                <>
                  <div className="text-2xl font-bold">{orders?.length || 0}</div>
                  <p className="text-xs text-muted-foreground">{isPtBr ? "Processados" : "Processed"}</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="products" className="space-y-4">
          <TabsList>
            <TabsTrigger value="products">{isPtBr ? "Produtos" : "Products"}</TabsTrigger>
            <TabsTrigger value="orders">{isPtBr ? "Pedidos" : "Orders"}</TabsTrigger>
          </TabsList>

          <TabsContent value="products">
            <Card>
              <CardHeader>
                <CardTitle>{isPtBr ? "Produtos" : "Products"}</CardTitle>
                <CardDescription>{isPtBr ? "Produtos sincronizados do TikTok Shop" : "Synced products from TikTok Shop"}</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingProducts ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
                  </div>
                ) : !products || products.length === 0 ? (
                  <div className="flex flex-col items-center py-12 text-muted-foreground">
                    <Package className="h-12 w-12 mb-3 opacity-30" />
                    <p>{isPtBr ? "Nenhum produto sincronizado" : "No synced products"}</p>
                    <p className="text-xs mt-1">{isPtBr ? "Conecte o TikTok Shop para sincronizar" : "Connect TikTok Shop to sync"}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {products.map((product) => (
                      <div key={product.id} className="flex items-center gap-4 p-3 rounded-lg border">
                        {product.image_url && (
                          <img src={product.image_url} alt="" className="h-14 w-14 rounded-lg object-cover" />
                        )}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-sm truncate">{product.title}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className={statusColors[product.status] || ""}>
                              {product.status}
                            </Badge>
                            {product.category && (
                              <span className="text-xs text-muted-foreground">{product.category}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-sm">{formatCurrency(product.price_amount)}</p>
                          <p className="text-xs text-muted-foreground">
                            {isPtBr ? `${product.inventory_count} em estoque` : `${product.inventory_count} in stock`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders">
            <Card>
              <CardHeader>
                <CardTitle>{isPtBr ? "Pedidos" : "Orders"}</CardTitle>
                <CardDescription>{isPtBr ? "Pedidos recentes do TikTok Shop" : "Recent TikTok Shop orders"}</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingOrders ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
                  </div>
                ) : !orders || orders.length === 0 ? (
                  <div className="flex flex-col items-center py-12 text-muted-foreground">
                    <ShoppingBag className="h-12 w-12 mb-3 opacity-30" />
                    <p>{isPtBr ? "Nenhum pedido encontrado" : "No orders found"}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((order) => (
                      <div key={order.id} className="flex items-center gap-4 p-3 rounded-lg border">
                        <div className="p-2 rounded-full bg-muted">
                          <CheckCircle className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-sm">#{order.tiktok_order_id.substring(0, 12)}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className={statusColors[order.status] || ""}>
                              {order.status}
                            </Badge>
                            {order.buyer_username && (
                              <span className="text-xs text-muted-foreground">@{order.buyer_username}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-sm">{formatCurrency(order.total_amount)}</p>
                          {order.order_created_at && (
                            <p className="text-xs text-muted-foreground">
                              {new Date(order.order_created_at).toLocaleDateString(isPtBr ? "pt-BR" : "en-US")}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
