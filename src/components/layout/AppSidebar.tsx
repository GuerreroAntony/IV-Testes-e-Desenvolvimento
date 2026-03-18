import { Users, Brain, Factory, Calendar, Target, BarChart3, Settings, Stethoscope, Image, Power, Rocket, UserCog, DollarSign, ClipboardList, Building2, Palette, Heart, Diamond, Handshake, Send, Sparkles, MessageSquare, ShoppingBag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { LogoCompact } from "@/components/brand/Logo";
import { NavLink as AppNavLink } from "@/components/NavLink";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAdminRole } from "@/hooks/useAdminRole";

export function AppSidebar() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { canSeeRoute } = useAdminRole();

  const mainNavItems = [
    { titleKey: "nav.unicornio", url: "/unicornio", icon: Diamond },
    { titleKey: "nav.getting_started", url: "/getting-started", icon: Rocket },
    { titleKey: "nav.influencers", url: "/dashboard", icon: Users },
    { titleKey: "nav.persona_engine", url: "/persona-engine", icon: Brain },
    { titleKey: "nav.content_factory", url: "/content-factory", icon: Factory },
    { titleKey: "nav.campaign_assets", url: "/campaign-assets", icon: Palette },
    { titleKey: "nav.visual_factory", url: "/visual-factory", icon: Image },
    { titleKey: "nav.scheduler", url: "/scheduler", icon: Calendar },
    { titleKey: "nav.campaigns", url: "/campaigns", icon: Target },
    { titleKey: "nav.analytics", url: "/analytics", icon: BarChart3 },
    { titleKey: "nav.financeiro", url: "/financeiro", icon: DollarSign },
    { titleKey: "nav.character_studio", url: "/character-studio", icon: Sparkles },
    { titleKey: "nav.messages", url: "/messages", icon: MessageSquare },
    { titleKey: "nav.tiktok_shop", url: "/tiktok-shop", icon: ShoppingBag },
  ];

  const systemNavItems = [
    { titleKey: "nav.users", url: "/users", icon: UserCog },
    { titleKey: "nav.brand_clients", url: "/brand-clients", icon: Building2 },
    { titleKey: "nav.crm", url: "/crm", icon: Handshake },
    { titleKey: "nav.publishing", url: "/publishing", icon: Send },
    { titleKey: "nav.waitlist", url: "/waitlist-admin", icon: ClipboardList },
    { titleKey: "nav.influencer_life", url: "/influencer-life", icon: Heart },
    { titleKey: "nav.automation", url: "/automation", icon: Power },
    { titleKey: "nav.diagnostics", url: "/diagnostics", icon: Stethoscope },
    { titleKey: "nav.settings", url: "/settings", icon: Settings },
  ];

  const visibleMain = mainNavItems.filter(item => canSeeRoute(item.url));
  const visibleSystem = systemNavItems.filter(item => canSeeRoute(item.url));

  return (
    <Sidebar className="border-r border-border/50">
      <SidebarHeader className="p-4 border-b border-border/50">
        <button 
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer"
          aria-label="Go to dashboard"
        >
          <LogoCompact size="md" />
        </button>
      </SidebarHeader>

      <SidebarContent>
        {visibleMain.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground/70">
              {t("nav.management")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleMain.map((item) => (
                  <SidebarMenuItem key={item.titleKey}>
                    <SidebarMenuButton asChild>
                      <AppNavLink 
                        to={item.url} 
                        end={item.url === "/"}
                        className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        activeClassName="bg-primary/10 text-primary font-medium"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{t(item.titleKey)}</span>
                      </AppNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleSystem.length > 0 && (
          <SidebarGroup className="mt-auto">
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground/70">
              {t("nav.system")}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleSystem.map((item) => (
                  <SidebarMenuItem key={item.titleKey}>
                    <SidebarMenuButton asChild>
                      <AppNavLink 
                        to={item.url} 
                        className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        activeClassName="bg-primary/10 text-primary font-medium"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{t(item.titleKey)}</span>
                      </AppNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
