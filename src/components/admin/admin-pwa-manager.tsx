"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, WifiOff, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useMarketplace } from "@/context/marketplace-context";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface AdminPwaContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  isIos: boolean;
  triggerInstall: () => Promise<void>;
}

const AdminPwaContext = createContext<AdminPwaContextValue>({
  canInstall: false,
  isInstalled: false,
  isIos: false,
  triggerInstall: async () => {},
});

/**
 * Clears Admin-only Service Worker caches on logout or session expiry.
 * Never affects authentication cookies for non-admin sessions.
 */
export async function clearAdminPwaCaches(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration("/admin/");
      reg?.active?.postMessage({ type: "CLEAR_ADMIN_CACHES" });
    }
  } catch {
    // Ignore SW postMessage failures
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("kovai-pg-admin-"))
          .map((k) => caches.delete(k))
      );
    }
  } catch {
    // Ignore Cache API errors
  }
}

export function AdminPwaManager({ children }: { children: React.ReactNode }) {
  const { refreshSession } = useMarketplace();
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const [hasInstallPrompt, setHasInstallPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState(false);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice && !standalone);

    setIsOffline(!window.navigator.onLine);

    const onOnline = () => {
      setIsOffline(false);
      void refreshSession();
    };
    const onOffline = () => setIsOffline(true);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setHasInstallPrompt(true);
    };

    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      setHasInstallPrompt(false);
      setIsInstalled(true);
      setIosGuideOpen(false);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    // Register dedicated Admin-only service worker strictly scoped to /admin/
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/admin/sw.js", { scope: "/admin/" })
        .then((reg) => {
          swRegRef.current = reg;
          if (reg.waiting) setUpdateWaiting(true);

          reg.addEventListener("updatefound", () => {
            const nextWorker = reg.installing;
            if (!nextWorker) return;
            nextWorker.addEventListener("statechange", () => {
              if (nextWorker.state === "installed" && navigator.serviceWorker.controller) {
                setUpdateWaiting(true);
              }
            });
          });
        })
        .catch(() => {
          // Ignore registration errors in unsupported environments
        });

      const onControllerChange = () => {
        if (reloadingRef.current) {
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

      return () => {
        window.removeEventListener("online", onOnline);
        window.removeEventListener("offline", onOffline);
        window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
        window.removeEventListener("appinstalled", onAppInstalled);
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      };
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [refreshSession]);

  const triggerInstall = useCallback(async () => {
    if (isInstalled) return;
    if (deferredPromptRef.current) {
      try {
        await deferredPromptRef.current.prompt();
        const choice = await deferredPromptRef.current.userChoice;
        if (choice.outcome === "accepted") {
          setHasInstallPrompt(false);
          setIsInstalled(true);
        }
      } finally {
        deferredPromptRef.current = null;
      }
      return;
    }
    if (isIos) {
      setIosGuideOpen(true);
    }
  }, [isInstalled, isIos]);

  const applyUpdate = useCallback(() => {
    const waiting = swRegRef.current?.waiting;
    if (waiting) {
      reloadingRef.current = true;
      waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }, []);

  const canInstall = !isInstalled && (hasInstallPrompt || isIos);

  return (
    <AdminPwaContext.Provider value={{ canInstall, isInstalled, isIos, triggerInstall }}>
      {isOffline && (
        <div
          role="status"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-warning-border bg-warning-subtle px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-xs font-semibold text-foreground"
        >
          <WifiOff className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
          <span>You&apos;re offline. Reconnect to continue managing Kovai PG.</span>
        </div>
      )}

      {updateWaiting && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-primary-border bg-background px-4 py-3 shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <RefreshCw className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-foreground">
            New version available. Refresh to update.
          </span>
          <Button size="sm" onClick={applyUpdate} className="shrink-0">
            Update
          </Button>
        </div>
      )}

      {children}

      <Modal
        open={iosGuideOpen}
        onClose={() => setIosGuideOpen(false)}
        title="Install Kovai PG Admin"
        description="Add the Admin portal directly to your iPhone or iPad Home Screen."
      >
        <div className="space-y-4 text-sm text-secondary-text">
          <ol className="space-y-2.5 list-none text-foreground">
            <li className="flex items-center gap-2">
              <span>1. Tap the</span>
              <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-xs font-semibold">
                <Share className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Share
              </span>
              <span>button in Safari</span>
            </li>
            <li>2. Select <strong>Add to Home Screen</strong></li>
            <li>3. Tap <strong>Add</strong></li>
          </ol>
          <Button className="w-full" onClick={() => setIosGuideOpen(false)}>
            Got it
          </Button>
        </div>
      </Modal>
    </AdminPwaContext.Provider>
  );
}

export function AdminInstallButton({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { canInstall, triggerInstall } = useContext(AdminPwaContext);
  const { session } = useMarketplace();

  // Strictly visible ONLY to authenticated Admins when browser supports installation and not already installed
  if (!session.isAuthenticated || session.role !== "admin" || !canInstall) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void triggerInstall()}
      aria-label="Install Kovai PG Admin"
      title="Install Kovai PG Admin"
      className={className}
    >
      <Download className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
      {!compact && <span>Install Admin App</span>}
    </Button>
  );
}
