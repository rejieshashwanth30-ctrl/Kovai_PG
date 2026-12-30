"use client";

import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";
import { useMarketplace } from "@/context/marketplace-context";
import { cn } from "@/lib/utils";

export function ToastContainer() {
  const { toasts, dismissToast } = useMarketplace();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-16 md:top-auto md:bottom-5 right-4 z-[60] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "warning"
              ? AlertTriangle
              : toast.variant === "danger"
                ? AlertCircle
                : Info;

        const accent =
          toast.variant === "success"
            ? "text-success"
            : toast.variant === "warning"
              ? "text-warning"
              : toast.variant === "danger"
                ? "text-danger"
                : "text-primary";

        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-[var(--shadow-popover)] animate-fade-in"
            )}
          >
            <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", accent)} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-muted-foreground">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md -mr-1.5 -mt-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
