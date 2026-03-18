import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { Save, Eye, EyeOff, Shield, AlertTriangle, User, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { BirthdayDatePicker } from "./BirthdayDatePicker";
import { InfluencerManagementSection } from "./InfluencerManagementSection";
import { useInfluencerCredentials, useSaveCredentials, decryptPassword, calculateAge } from "@/hooks/useInfluencerCredentials";
import { useInfluencer } from "@/hooks/useInfluencers";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface AdminCredentialsTabProps {
  influencerId: string;
}

export const AdminCredentialsTab = ({ influencerId }: AdminCredentialsTabProps) => {
  const { language } = useLanguage();
  const { data: credentials, isLoading } = useInfluencerCredentials(influencerId);
  const { data: influencer } = useInfluencer(influencerId);
  const saveCredentials = useSaveCredentials();

  const [showGmailPassword, setShowGmailPassword] = useState(false);
  const [showInstagramPassword, setShowInstagramPassword] = useState(false);
  
  const [form, setForm] = useState({
    birth_date: null as Date | null,
    birth_date_source: "manual" as string,
    gmail_email: "",
    gmail_password: "",
    instagram_username: "",
    instagram_password: "",
    notes: "",
  });

  // Initialize form when credentials load
  useEffect(() => {
    if (credentials) {
      setForm({
        birth_date: credentials.birth_date ? new Date(credentials.birth_date) : null,
        birth_date_source: credentials.birth_date_source || "manual",
        gmail_email: credentials.gmail_email || "",
        gmail_password: credentials.gmail_password_encrypted ? decryptPassword(credentials.gmail_password_encrypted) : "",
        instagram_username: credentials.instagram_username || "",
        instagram_password: credentials.instagram_password_encrypted ? decryptPassword(credentials.instagram_password_encrypted) : "",
        notes: credentials.notes || "",
      });
    }
  }, [credentials]);

  const handleBirthDateChange = useCallback((date: Date | null) => {
    setForm(f => ({ 
      ...f, 
      birth_date: date, 
      birth_date_source: "manual" 
    }));
  }, []);

  const handleSave = () => {
    saveCredentials.mutate({
      influencerId,
      data: {
        birth_date: form.birth_date ? format(form.birth_date, "yyyy-MM-dd") : null,
        birth_date_source: "manual",
        gmail_email: form.gmail_email,
        gmail_password: form.gmail_password,
        instagram_username: form.instagram_username,
        instagram_password: form.instagram_password,
        notes: form.notes,
      },
    });
  };

  const calculatedAge = form.birth_date ? calculateAge(format(form.birth_date, "yyyy-MM-dd")) : null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Security Warning */}
      <Alert className="border-amber-500/50 bg-amber-500/10">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertDescription className="text-amber-700 dark:text-amber-300">
          {t("admin.security_warning", language)}
        </AlertDescription>
      </Alert>

      {/* Administrative Identity */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5" />
              <CardTitle>{t("admin.identity_section", language)}</CardTitle>
            </div>
            <Badge 
              variant="outline" 
              className={cn(
                "text-xs",
                form.birth_date_source === "auto" 
                  ? "bg-blue-500/10 text-blue-600 border-blue-500/30" 
                  : "bg-green-500/10 text-green-600 border-green-500/30"
              )}
            >
              {form.birth_date_source === "auto" ? (
                <><Sparkles className="h-3 w-3 mr-1" />{t("admin.source_auto", language)}</>
              ) : (
                t("admin.source_manual", language)
              )}
            </Badge>
          </div>
          <CardDescription>
            {t("admin.identity_desc", language)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t("admin.birth_date", language)}</Label>
            <BirthdayDatePicker
              value={form.birth_date}
              onChange={handleBirthDateChange}
            />
          </div>
          
          {calculatedAge !== null && (
            <div className="p-3 rounded-lg bg-muted/50 border">
              <p className="text-sm">
                {t("admin.current_age", language)}: <span className="font-bold text-lg text-foreground">{calculatedAge} {t("admin.years", language)}</span>
              </p>
            </div>
          )}

          {!form.birth_date && (
            <p className="text-xs text-muted-foreground">
              {t("admin.birth_date_auto_hint", language)}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Gmail Credentials */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Gmail
          </CardTitle>
          <CardDescription>
            {t("admin.gmail_desc", language)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t("admin.gmail_email", language)}</Label>
            <Input
              type="email"
              value={form.gmail_email}
              onChange={(e) => setForm(f => ({ ...f, gmail_email: e.target.value }))}
              placeholder="influencer@gmail.com"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("admin.gmail_password", language)}</Label>
            <div className="relative">
              <Input
                type={showGmailPassword ? "text" : "password"}
                value={form.gmail_password}
                onChange={(e) => setForm(f => ({ ...f, gmail_password: e.target.value }))}
                placeholder="••••••••"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => setShowGmailPassword(!showGmailPassword)}
              >
                {showGmailPassword ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Instagram Credentials */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Instagram
          </CardTitle>
          <CardDescription>
            {t("admin.instagram_desc", language)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t("admin.instagram_username", language)}</Label>
            <Input
              type="text"
              value={form.instagram_username}
              onChange={(e) => setForm(f => ({ ...f, instagram_username: e.target.value }))}
              placeholder="@username"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("admin.instagram_password", language)}</Label>
            <div className="relative">
              <Input
                type={showInstagramPassword ? "text" : "password"}
                value={form.instagram_password}
                onChange={(e) => setForm(f => ({ ...f, instagram_password: e.target.value }))}
                placeholder="••••••••"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => setShowInstagramPassword(!showInstagramPassword)}
              >
                {showInstagramPassword ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader>
          <CardTitle>{t("admin.notes", language)}</CardTitle>
          <CardDescription>
            {t("admin.notes_desc", language)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={form.notes}
            onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))}
            placeholder={t("admin.notes_placeholder", language)}
            rows={4}
          />
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button 
          onClick={handleSave} 
          className="gap-2"
          disabled={saveCredentials.isPending}
        >
          <Save className="h-4 w-4" />
          {saveCredentials.isPending ? t("msg.loading", language) : t("admin.save_credentials", language)}
        </Button>
      </div>

      <Separator className="my-6" />

      {/* Influencer Management Section */}
      {influencer && (
        <InfluencerManagementSection
          influencerId={influencerId}
          influencerName={influencer.name}
          influencerHandle={influencer.handle}
          influencerStatus={influencer.status}
        />
      )}
    </div>
  );
};
