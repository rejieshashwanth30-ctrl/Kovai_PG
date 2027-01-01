"use client";

import { AlertTriangle, Clock, CheckCircle2, XCircle } from "lucide-react";
import type { Availability } from "@/types/domain";
import { useLanguage } from "@/context/language-context";
import { cn, formatRelativeTime, isAvailabilityStale } from "@/lib/utils";

export function PropertyAvailability({ availability }: { availability: Availability }) {
  const { t } = useLanguage();
  const stale = isAvailabilityStale(availability.lastUpdatedAt);
  const label =
    availability.status === "full"
      ? t("common.currentlyFull")
      : availability.status === "limited"
        ? t("common.limitedAvailability")
        : t("common.available");

  const Icon =
    availability.status === "full"
      ? XCircle
      : availability.status === "limited"
        ? AlertTriangle
        : CheckCircle2;

  return (
    <section aria-labelledby="availability-heading" className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="availability-heading" className="text-base font-semibold text-foreground">
            {t("property.currentAvailability")}
          </h2>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {availability.status === "full"
              ? t("common.bedAvailable", { count: 0 })
              : t("common.bedAvailable", { count: availability.availableBeds })}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
            availability.status === "full"
              ? "bg-danger-subtle text-danger border-danger-border"
              : availability.status === "limited"
                ? "bg-warning-subtle text-warning border-warning-border"
                : "bg-success-subtle text-success border-success-border"
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t("property.lastUpdated", { time: formatRelativeTime(availability.lastUpdatedAt) })}</span>
      </div>

      {stale && (
        <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2.5 text-xs text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t("property.availabilityMayChange")}</p>
            <p className="mt-0.5 text-warning/90">
              {t("property.confirmWithOwner", { time: formatRelativeTime(availability.lastUpdatedAt) })}
            </p>
          </div>
        </div>
      )}

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        {t("property.ownerProvidedNote")}
      </p>
    </section>
  );
}
