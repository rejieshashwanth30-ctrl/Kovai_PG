"use client";

import { useEffect } from "react";
import { MarketplaceProvider } from "@/context/marketplace-context";
import { ToastContainer } from "@/components/ui/toast";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW registration failures in non-HTTPS local preview
      });
    }
  }, []);

  return (
    <MarketplaceProvider>
      {children}
      <ToastContainer />
    </MarketplaceProvider>
  );
}
