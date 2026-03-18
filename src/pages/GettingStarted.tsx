import { Rocket } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OverviewSection } from "@/components/getting-started/OverviewSection";
import { AdminSection } from "@/components/getting-started/AdminSection";
import { ClientB2BSection } from "@/components/getting-started/ClientB2BSection";
import { CreatorSection } from "@/components/getting-started/CreatorSection";
import { IntegrationsStatusSection } from "@/components/getting-started/IntegrationsStatusSection";
import { DemoSecuritySection } from "@/components/getting-started/DemoSecuritySection";
import { QuickStartSection } from "@/components/getting-started/QuickStartSection";

const GettingStarted = () => {
  return (
    <DashboardLayout>
      <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center space-y-3 py-6">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary/10 mb-2">
            <Rocket className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Comece Aqui</h1>
          <p className="text-muted-foreground text-base max-w-2xl mx-auto">
            Manual operacional do Influencer OS. Tudo que você precisa saber para operar a plataforma,
            organizado por perfil de uso.
          </p>
        </div>

        {/* 1. Visão Geral */}
        <OverviewSection />

        {/* 2. Como Operar por Perfil */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">Como Operar por Perfil</h2>
          <Tabs defaultValue="admin" className="w-full">
            <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex">
              <TabsTrigger value="admin">Admin</TabsTrigger>
              <TabsTrigger value="client">Cliente B2B</TabsTrigger>
              <TabsTrigger value="creator">Criador</TabsTrigger>
            </TabsList>
            <TabsContent value="admin" className="mt-4">
              <AdminSection />
            </TabsContent>
            <TabsContent value="client" className="mt-4">
              <ClientB2BSection />
            </TabsContent>
            <TabsContent value="creator" className="mt-4">
              <CreatorSection />
            </TabsContent>
          </Tabs>
        </div>

        {/* 6. Status das Integrações */}
        <IntegrationsStatusSection />

        {/* 7. Modo Demo e Segurança */}
        <DemoSecuritySection />

        {/* 8. Quick Start */}
        <QuickStartSection />
      </div>
    </DashboardLayout>
  );
};

export default GettingStarted;
