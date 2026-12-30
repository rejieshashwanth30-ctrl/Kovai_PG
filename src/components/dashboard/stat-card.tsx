import React from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "primary";
}

export function StatCard({ label, value, subtext, icon, tone = "default" }: StatCardProps) {
  const iconTone =
    tone === "success"
      ? "bg-success-subtle text-success border-success-border"
      : tone === "warning"
        ? "bg-warning-subtle text-warning border-warning-border"
        : tone === "primary"
          ? "bg-primary-subtle text-primary border-primary-border"
          : "bg-muted text-secondary-text border-border";

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)]">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
              iconTone
            )}
          >
            {icon}
          </div>
        )}
      </div>
      {subtext && <p className="mt-2.5 text-xs text-muted-foreground">{subtext}</p>}
    </div>
  );
}
