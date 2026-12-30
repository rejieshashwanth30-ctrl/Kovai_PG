import { AlertTriangle, Clock, CheckCircle2, XCircle } from "lucide-react";
import type { Availability } from "@/types/domain";
import { cn, formatRelativeTime, isAvailabilityStale } from "@/lib/utils";

export function PropertyAvailability({ availability }: { availability: Availability }) {
  const stale = isAvailabilityStale(availability.lastUpdatedAt);
  const label =
    availability.status === "full"
      ? "Currently full"
      : availability.status === "limited"
        ? "Limited availability"
        : "Available";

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
            Current Availability
          </h2>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {availability.status === "full"
              ? "0 beds available"
              : `${availability.availableBeds} ${availability.availableBeds === 1 ? "bed" : "beds"} available`}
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
        <span>Last updated: {formatRelativeTime(availability.lastUpdatedAt)}</span>
      </div>

      {stale && (
        <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-subtle px-3 py-2.5 text-xs text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Availability may have changed</p>
            <p className="mt-0.5 text-warning/90">
              Last updated {formatRelativeTime(availability.lastUpdatedAt)}. Please confirm directly with the owner before visiting.
            </p>
          </div>
        </div>
      )}

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Availability information is provided by the property owner and may change.
      </p>
    </section>
  );
}
