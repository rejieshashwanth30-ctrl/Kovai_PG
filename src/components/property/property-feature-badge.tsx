"use client";

import {
  BedDouble,
  Bus,
  ClipboardList,
  IndianRupee,
  Languages,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import type { Property } from "@/types/domain";
import {
  getAvailableFeatureBadges,
  type PropertyFeatureBadgeKind,
} from "@/lib/property-features";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

const BADGE_META: Record<
  PropertyFeatureBadgeKind,
  {
    icon: React.ComponentType<{ className?: string }>;
    labelKey: string;
    subKey: string;
    tone: string;
  }
> = {
  short_stay: {
    icon: BedDouble,
    labelKey: "offers.shortStay",
    subKey: "offers.shortStaySub",
    tone: "bg-amber-50 text-amber-800 border-amber-200/90",
  },
  safety: {
    icon: ShieldCheck,
    labelKey: "offers.safety",
    subKey: "offers.safetySub",
    tone: "bg-emerald-50 text-emerald-800 border-emerald-200/90",
  },
  languages: {
    icon: Languages,
    labelKey: "offers.languages",
    subKey: "offers.languagesSub",
    tone: "bg-primary-subtle text-primary border-primary-border",
  },
  move_in_cost: {
    icon: IndianRupee,
    labelKey: "offers.moveInCost",
    subKey: "offers.moveInCostSub",
    tone: "bg-surface text-foreground border-border",
  },
  house_rules: {
    icon: ClipboardList,
    labelKey: "offers.houseRules",
    subKey: "offers.houseRulesSub",
    tone: "bg-surface text-foreground border-border",
  },
  getting_around: {
    icon: Bus,
    labelKey: "offers.gettingAround",
    subKey: "offers.gettingAroundSub",
    tone: "bg-surface text-foreground border-border",
  },
  qr_ready: {
    icon: QrCode,
    labelKey: "offers.qrReady",
    subKey: "offers.qrReadySub",
    tone: "bg-indigo-50 text-indigo-800 border-indigo-200/90",
  },
};

/**
 * Reusable truthful feature badge with icon + visible text label (never color alone).
 */
export function PropertyFeatureBadge({
  kind,
  className,
}: {
  kind: PropertyFeatureBadgeKind;
  className?: string;
}) {
  const { t } = useLanguage();
  const meta = BADGE_META[kind];
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0",
        meta.tone,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(meta.labelKey)}</span>
    </span>
  );
}

/**
 * Compact "What this PG offers" summary near the top of the property details page.
 * Dynamically displays ONLY features that have real stored data.
 */
export function WhatThisPgOffers({ property }: { property: Property }) {
  const { t } = useLanguage();
  const badges = getAvailableFeatureBadges(property);
  if (badges.length === 0) return null;

  return (
    <section aria-labelledby="offers-heading" className="space-y-3">
      <h2 id="offers-heading" className="text-base font-semibold text-foreground">
        {t("offers.title")}
      </h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {badges.map((kind) => {
          const meta = BADGE_META[kind];
          const Icon = meta.icon;
          return (
            <div
              key={kind}
              className="flex min-w-0 items-start gap-2.5 rounded-xl border border-border bg-card p-3 shadow-[var(--shadow-subtle)]"
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                  meta.tone
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {t(meta.labelKey)}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                  {t(meta.subKey)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
