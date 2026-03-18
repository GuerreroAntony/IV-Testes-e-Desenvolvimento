import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthGateProvider } from "@/contexts/AuthGateContext";
import { BrandAuthProvider } from "@/contexts/BrandAuthContext";
import { BrandClientAuthProvider } from "@/contexts/BrandClientAuthContext";
import { CreatorAuthProvider } from "@/contexts/CreatorAuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { CreatorProtectedRoute } from "@/components/auth/CreatorProtectedRoute";
import { AdsProtectedRoute } from "@/components/auth/AdsProtectedRoute";
import { BrandClientProtectedRoute } from "@/components/auth/BrandClientProtectedRoute";
import Index from "./pages/Index";
import InfluencerDetail from "./pages/InfluencerDetail";
import PersonaEngine from "./pages/PersonaEngine";
import ContentFactory from "./pages/ContentFactory";
import Scheduler from "./pages/Scheduler";
import Campaigns from "./pages/Campaigns";
import CampaignDetail from "./pages/CampaignDetail";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Diagnostics from "./pages/Diagnostics";
import ExportAllData from "./pages/ExportAllData";
import VisualFactory from "./pages/VisualFactory";
import Automation from "./pages/Automation";
import Login from "./pages/Login";
import OAuthCallback from "./pages/OAuthCallback";
import DemoMode from "./pages/DemoMode";
import GettingStarted from "./pages/GettingStarted";
import BrandLogin from "./pages/BrandLogin";
import BrandPortal from "./pages/BrandPortal";
import BrandCampaignView from "./pages/BrandCampaignView";
import PoliticaDePrivacidade from "./pages/PoliticaDePrivacidade";
import AdsLanding from "./pages/AdsLanding";
import AdsCampaignWizard from "./pages/AdsCampaignWizard";
import CreateVirtualInfluencerWizard from "./pages/CreateVirtualInfluencerWizard";
import OwnerInfluencerProfile from "./pages/OwnerInfluencerProfile";
import CreatorLanding from "./pages/CreatorLanding";


import AccountHome from "./pages/AccountHome";
import AdvertiserDashboard from "./pages/AdvertiserDashboard";
import AdsAuth from "./pages/AdsAuth";
import MyCampaigns from "./pages/MyCampaigns";
import CampaignApprovalFlow from "./pages/CampaignApprovalFlow";
import NotFound from "./pages/NotFound";
import Users from "./pages/Users";
import UserDetail from "./pages/UserDetail";
import Financeiro from "./pages/Financeiro";
import Waitlist from "./pages/Waitlist";
import WaitlistAdmin from "./pages/WaitlistAdmin";
import BrandClients from "./pages/BrandClients";
import BrandClientDetail from "./pages/BrandClientDetail";
import BrandClientForm from "./pages/BrandClientForm";
import ClientLogin from "./pages/ClientLogin";
import ClientDashboard from "./pages/ClientDashboard";
import ClientInternalCampaign from "./pages/ClientInternalCampaign";
import ClientResetPassword from "./pages/ClientResetPassword";
import CampaignAssets from "./pages/CampaignAssets";
// ClientsContracts route now redirects to /brand-clients
import ClientContractPage from "./pages/ClientContractPage";
import ClientBriefPage from "./pages/ClientBriefPage";
import ClientQuotePage from "./pages/ClientQuotePage";
import ClientCreativeBank from "./pages/ClientCreativeBank";
import ClientBrandGuide from "./pages/ClientBrandGuide";
import ClientAgency from "./pages/ClientAgency";
import InfluencerLifePage from "./pages/InfluencerLifePage";
import CreatorInfluencerLife from "./pages/CreatorInfluencerLife";
import ClientInfluencerBehavior from "./pages/ClientInfluencerBehavior";
import Unicornio from "./pages/Unicornio";
import UnicornioPublic from "./pages/UnicornioPublic";
import CrmPage from "./pages/CrmPage";
import CrmLeadDetail from "./pages/CrmLeadDetail";
import CrmNewLead from "./pages/CrmNewLead";
import PublishingDashboard from "./pages/PublishingDashboard";
import CharacterStudio from "./pages/CharacterStudio";
import CreateCharacterWizard from "./pages/CreateCharacterWizard";
import CharacterDetail from "./pages/CharacterDetail";
import Messages from "./pages/Messages";
import TikTokShop from "./pages/TikTokShop";
const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <BrowserRouter>
          <BrandAuthProvider>
            <BrandClientAuthProvider>
              <CreatorAuthProvider>
                <AuthGateProvider>
                <TooltipProvider>
                  <Toaster />
                  <Sonner />
                  <Routes>
                  {/* Public Routes - Creator Landing is the default entry point */}
                    <Route path="/" element={<CreatorLanding />} />
                    <Route path="/ads" element={<AdsLanding />} />
                    <Route path="/ads/login" element={<AdsAuth />} />
                    <Route path="/ads/signup" element={<AdsAuth />} />
                    <Route path="/ads/campaign" element={<AdsProtectedRoute><AdsCampaignWizard /></AdsProtectedRoute>} />
                    <Route path="/ads/campaign/:campaignId" element={<AdsProtectedRoute><CampaignApprovalFlow /></AdsProtectedRoute>} />
                    <Route path="/ads/campanhas" element={<AdsProtectedRoute><MyCampaigns /></AdsProtectedRoute>} />
                    <Route path="/ads/create-influencer" element={<AdsProtectedRoute><CreateVirtualInfluencerWizard /></AdsProtectedRoute>} />
                    <Route path="/creator" element={<CreatorLanding />} />
                    <Route path="/creator/auth" element={<Navigate to="/minhaconta" replace />} />
                    <Route path="/minhaconta" element={<AdsAuth />} />
                    <Route path="/waitlist" element={<Waitlist />} />
                    <Route path="/politicadeprivacidade" element={<PoliticaDePrivacidade />} />
                    <Route path="/pitch" element={<UnicornioPublic />} />
                    
                    {/* Creator Protected Routes */}
                    <Route path="/account" element={<CreatorProtectedRoute><AccountHome /></CreatorProtectedRoute>} />
                    <Route path="/owner" element={<Navigate to="/account" replace />} />
                    <Route path="/account/influencer/:id" element={<CreatorProtectedRoute><OwnerInfluencerProfile /></CreatorProtectedRoute>} />
                    <Route path="/account/influencer/:id/life" element={<CreatorProtectedRoute><CreatorInfluencerLife /></CreatorProtectedRoute>} />
                    {/* Legacy route redirect */}
                    <Route path="/owner/influencer/:id" element={<Navigate to="/account/influencer/:id" replace />} />
                    <Route path="/advertiser" element={<CreatorProtectedRoute><AdvertiserDashboard /></CreatorProtectedRoute>} />
                    
                    {/* Admin Routes */}
                    <Route path="/influenceros" element={<Login />} />
                    <Route path="/oauth/instagram/callback" element={<OAuthCallback />} />
                    <Route path="/oauth/tiktok/callback" element={<OAuthCallback />} />
                    <Route path="/dashboard" element={<ProtectedRoute><Index /></ProtectedRoute>} />
                    <Route path="/unicornio" element={<ProtectedRoute><Unicornio /></ProtectedRoute>} />
                    <Route path="/getting-started" element={<ProtectedRoute><GettingStarted /></ProtectedRoute>} />
                    <Route path="/influencer/:id" element={<ProtectedRoute><InfluencerDetail /></ProtectedRoute>} />
                    <Route path="/persona-engine" element={<ProtectedRoute><PersonaEngine /></ProtectedRoute>} />
                    <Route path="/content-factory" element={<ProtectedRoute><ContentFactory /></ProtectedRoute>} />
                    <Route path="/campaign-assets" element={<ProtectedRoute><CampaignAssets /></ProtectedRoute>} />
                    <Route path="/visual-factory" element={<ProtectedRoute><VisualFactory /></ProtectedRoute>} />
                    <Route path="/scheduler" element={<ProtectedRoute><Scheduler /></ProtectedRoute>} />
                    <Route path="/campaigns" element={<ProtectedRoute><Campaigns /></ProtectedRoute>} />
                    <Route path="/campaigns/:id" element={<ProtectedRoute><CampaignDetail /></ProtectedRoute>} />
                    <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
                    <Route path="/financeiro" element={<ProtectedRoute><Financeiro /></ProtectedRoute>} />
                    <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
                    <Route path="/tiktok-shop" element={<ProtectedRoute><TikTokShop /></ProtectedRoute>} />
                    <Route path="/automation" element={<ProtectedRoute><Automation /></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                    <Route path="/diagnostics" element={<ProtectedRoute><Diagnostics /></ProtectedRoute>} />
                    <Route path="/export-data" element={<ProtectedRoute><ExportAllData /></ProtectedRoute>} />
                    <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
                    <Route path="/users/:id" element={<ProtectedRoute><UserDetail /></ProtectedRoute>} />
                    <Route path="/waitlist-admin" element={<ProtectedRoute><WaitlistAdmin /></ProtectedRoute>} />
                    <Route path="/brand-clients" element={<ProtectedRoute><BrandClients /></ProtectedRoute>} />
                    <Route path="/brand-clients/new" element={<ProtectedRoute><BrandClientForm /></ProtectedRoute>} />
                    <Route path="/brand-clients/:id" element={<ProtectedRoute><BrandClientDetail /></ProtectedRoute>} />
                    <Route path="/brand-clients/:id/edit" element={<ProtectedRoute><BrandClientForm /></ProtectedRoute>} />
                    <Route path="/clients-contracts" element={<Navigate to="/brand-clients" replace />} />
                    <Route path="/crm" element={<ProtectedRoute><CrmPage /></ProtectedRoute>} />
                    <Route path="/crm/new" element={<ProtectedRoute><CrmNewLead /></ProtectedRoute>} />
                    <Route path="/crm/:id" element={<ProtectedRoute><CrmLeadDetail /></ProtectedRoute>} />
                    <Route path="/publishing" element={<ProtectedRoute><PublishingDashboard /></ProtectedRoute>} />
                    <Route path="/demo" element={<ProtectedRoute><DemoMode /></ProtectedRoute>} />
                    <Route path="/influencer-life" element={<ProtectedRoute><InfluencerLifePage /></ProtectedRoute>} />
                    <Route path="/character-studio" element={<ProtectedRoute><CharacterStudio /></ProtectedRoute>} />
                    <Route path="/character-studio/create" element={<ProtectedRoute><CreateCharacterWizard /></ProtectedRoute>} />
                    <Route path="/character-studio/:id" element={<ProtectedRoute><CharacterDetail /></ProtectedRoute>} />
                    
                    {/* Brand Portal Routes (separate auth) */}
                    <Route path="/brand-login" element={<BrandLogin />} />
                    <Route path="/brand-portal" element={<BrandPortal />} />
                    <Route path="/brand-portal/campaign/:id" element={<BrandCampaignView />} />
                    
                    {/* Client Portal Routes (brand_client auth) */}
                    <Route path="/client/login" element={<ClientLogin />} />
                    <Route path="/client/reset-password" element={<ClientResetPassword />} />
                    <Route path="/client" element={<BrandClientProtectedRoute><ClientDashboard /></BrandClientProtectedRoute>} />
                    <Route path="/client/campaign/new" element={<BrandClientProtectedRoute><ClientInternalCampaign /></BrandClientProtectedRoute>} />
                    <Route path="/client/contract" element={<BrandClientProtectedRoute><ClientContractPage /></BrandClientProtectedRoute>} />
                    <Route path="/client/brief" element={<BrandClientProtectedRoute><ClientBriefPage /></BrandClientProtectedRoute>} />
                    <Route path="/client/quote" element={<BrandClientProtectedRoute><ClientQuotePage /></BrandClientProtectedRoute>} />
                    <Route path="/client/creative-bank" element={<BrandClientProtectedRoute><ClientCreativeBank /></BrandClientProtectedRoute>} />
                    <Route path="/client/brand-guide" element={<BrandClientProtectedRoute><ClientBrandGuide /></BrandClientProtectedRoute>} />
                    <Route path="/client/agency" element={<BrandClientProtectedRoute><ClientAgency /></BrandClientProtectedRoute>} />
                    <Route path="/client/influencer/:id/behavior" element={<BrandClientProtectedRoute><ClientInfluencerBehavior /></BrandClientProtectedRoute>} />
                    
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </TooltipProvider>
              </AuthGateProvider>
            </CreatorAuthProvider>
          </BrandClientAuthProvider>
        </BrandAuthProvider>
        </BrowserRouter>
      </LanguageProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;