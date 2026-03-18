import React, { createContext, useContext, useMemo } from "react";
import { useSettings } from "@/hooks/useSettings";
import { SupportedLanguage, t as translate } from "@/lib/i18n";

interface LanguageContextType {
  language: SupportedLanguage;
  t: (key: string) => string;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "pt-BR",
  t: (key) => key,
  isLoading: true,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: settings, isLoading } = useSettings();
  
  const language = (settings?.platform_language || "pt-BR") as SupportedLanguage;
  
  const value = useMemo(() => ({
    language,
    t: (key: string) => translate(key, language),
    isLoading,
  }), [language, isLoading]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
