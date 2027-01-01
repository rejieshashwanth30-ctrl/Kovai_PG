"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_META,
  type Locale,
  type LocaleMeta,
  type TranslationVars,
  translate,
} from "@/lib/i18n";

interface LanguageContextValue {
  locale: Locale;
  meta: LocaleMeta;
  setLocale: (next: Locale) => void;
  t: (key: string, vars?: TranslationVars) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function writeLocaleCookie(locale: Locale) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function LanguageProvider({
  initialLocale = DEFAULT_LOCALE,
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [, startTransition] = useTransition();

  // Keep <html lang="..."> synchronized on client transitions
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = LOCALE_META[locale].htmlLang;
    }
  }, [locale]);

  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return;
      setLocaleState(next);
      writeLocaleCookie(next);
      if (typeof document !== "undefined") {
        document.documentElement.lang = LOCALE_META[next].htmlLang;
      }
      startTransition(() => {
        router.refresh();
      });
    },
    [locale, router]
  );

  const t = useCallback(
    (key: string, vars?: TranslationVars) => translate(locale, key, vars),
    [locale]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      meta: LOCALE_META[locale],
      setLocale,
      t,
    }),
    [locale, setLocale, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      locale: DEFAULT_LOCALE,
      meta: LOCALE_META[DEFAULT_LOCALE],
      setLocale: () => {},
      t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
    };
  }
  return ctx;
}
