"use client";

import { useEffect } from "react";
import { MarketplaceProvider } from "@/context/marketplace-context";
import { LanguageProvider } from "@/context/language-context";
import { ToastContainer } from "@/components/ui/toast";
import { VisitorTracker } from "@/components/analytics/visitor-tracker";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

export function Providers({
  initialLocale = DEFAULT_LOCALE,
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // Public Kovai PG pages are NOT a PWA — cleanly remove any legacy root-scoped /sw.js
    // without touching the dedicated Admin-only service worker scoped to /admin/.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          const scriptUrl =
            reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL ?? "";
          const scopePath = (() => {
            try {
              return new URL(reg.scope).pathname;
            } catch {
              return "";
            }
          })();
          if (scopePath === "/" || (scriptUrl.endsWith("/sw.js") && !scriptUrl.endsWith("/admin/sw.js"))) {
            void reg.unregister();
          }
        }
      })
      .catch(() => {});

    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => {
          for (const key of keys) {
            if (key.startsWith("kovai-pg-shell-")) {
              void caches.delete(key);
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  return (
    <LanguageProvider initialLocale={initialLocale}>
      <MarketplaceProvider>
        <VisitorTracker />
        {children}
        <ToastContainer />
      </MarketplaceProvider>
    </LanguageProvider>
  );
}
