"use client";

import { useEffect } from "react";
import { MarketplaceProvider } from "@/context/marketplace-context";
import { ToastContainer } from "@/components/ui/toast";

export function Providers({ children }: { children: React.ReactNode }) {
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
          if (scopePath === "/" || scriptUrl.endsWith("/sw.js") && !scriptUrl.endsWith("/admin/sw.js")) {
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
    <MarketplaceProvider>
      {children}
      <ToastContainer />
    </MarketplaceProvider>
  );
}
