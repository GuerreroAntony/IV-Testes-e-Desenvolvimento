import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Calendar, Megaphone, TrendingUp, Users, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

const DEMO_EMAILS = [
  "dogeram.demo@influencersvirtuais.com.br",
  "platform.demo@influencersvirtuais.com.br",
];

interface DemoModeBannerProps {
  variant: "advertiser" | "platform";
}

export function DemoModeBanner({ variant }: DemoModeBannerProps) {
  const navigate = useNavigate();
  const { user } = useCreatorAuth();
  const [dismissed, setDismissed] = useState(false);

  // Only show for demo users
  const isDemoUser = user?.email && DEMO_EMAILS.includes(user.email);

  if (!isDemoUser || dismissed) return null;

  const advertiserLinks = [
    { label: "Campanha", icon: Megaphone, path: "/advertiser" },
    { label: "Calendário", icon: Calendar, path: "/advertiser", tab: "calendar" },
    { label: "Métricas", icon: TrendingUp, path: "/advertiser" },
  ];

  const platformLinks = [
    { label: "Influencers", icon: Users, path: "/account", tab: "influencers" },
    { label: "Calendário", icon: Calendar, path: "/account", tab: "calendar" },
    { label: "Conteúdo", icon: Sparkles, path: "/account", tab: "content" },
  ];

  const links = variant === "advertiser" ? advertiserLinks : platformLinks;

  return (
    <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10 border-b border-primary/20">
      <div className="max-w-6xl mx-auto px-4 py-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="bg-primary/10 border-primary/30 text-primary font-medium">
              Modo Demo
            </Badge>
            <div className="hidden sm:flex items-center gap-2">
              {links.map((link) => (
                <Button
                  key={link.label}
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  onClick={() => navigate(link.path)}
                >
                  <link.icon className="h-3.5 w-3.5" />
                  {link.label}
                </Button>
              ))}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            onClick={() => setDismissed(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
