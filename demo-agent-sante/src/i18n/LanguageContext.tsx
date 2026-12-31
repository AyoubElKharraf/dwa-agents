import React, { createContext, useContext, useEffect, useState } from "react";
import { translateKey, type AppLang } from "./translations";

interface LanguageContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  dir: "rtl" | "ltr";
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Fournisseur global de langue (`fr` | `ar` | `en`) synchronisé avec `localStorage`
 * et les attributs `lang` / `dir` de la balise racine `<html>`.
 */
export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem("marocpulse_lang")?.toLowerCase();
      if (saved === "fr" || saved === "ar" || saved === "en") return saved;
    } catch {
      // ignore storage errors
    }
    return "fr";
  });

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      localStorage.setItem("marocpulse_lang", next);
    } catch {
      // ignore
    }
  };

  const dir: "rtl" | "ltr" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const t = (key: string, params?: Record<string, string | number>) =>
    translateKey(key, lang, params);

  return (
    <LanguageContext.Provider value={{ lang, setLang, dir, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}
