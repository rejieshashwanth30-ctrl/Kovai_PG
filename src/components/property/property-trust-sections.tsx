"use client";

import {
  BedDouble,
  Camera,
  CloudRain,
  DoorClosed,
  Droplets,
  Info,
  Lightbulb,
  QrCode,
  Shield,
  ShieldCheck,
} from "lucide-react";
import type { Property } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { hasSafetyInfo, hasShortStayInfo } from "@/lib/property-features";
import { isPropertyQrEligible } from "@/lib/qr-standee";
import { useLanguage } from "@/context/language-context";
import { formatINR } from "@/lib/utils";

export function PropertyShortStaySection({ property }: { property: Property }) {
  const { t } = useLanguage();
  if (!hasShortStayInfo(property)) return null;

  const showDaily =
    Boolean(property.shortStayDailyAvailable) &&
    typeof property.shortStayDailyPrice === "number" &&
    property.shortStayDailyPrice >= 100;
  const showWeekly =
    Boolean(property.shortStayWeeklyAvailable) &&
    typeof property.shortStayWeeklyPrice === "number" &&
    property.shortStayWeeklyPrice >= 500;

  return (
    <section
      aria-labelledby="short-stay-heading"
      className="rounded-xl border border-amber-200 bg-amber-50/55 p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-background text-amber-700">
            <BedDouble className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="short-stay-heading" className="text-base font-semibold text-foreground">
              {t("shortStay.badgeAvailable")}
            </h2>
            {typeof property.shortStayMinimumNights === "number" &&
              property.shortStayMinimumNights >= 1 && (
                <p className="text-xs text-secondary-text">
                  {t("shortStay.minNights", { count: property.shortStayMinimumNights })}
                </p>
              )}
          </div>
        </div>
        <Badge variant="warning" className="gap-1">
          <BedDouble className="h-3 w-3" aria-hidden="true" />
          {t("shortStay.badge")}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-3">
        {showDaily && (
          <div className="rounded-lg border border-amber-200/80 bg-background px-4 py-2.5">
            <p className="text-[11px] font-medium text-muted-foreground">{t("shortStay.dailyOption")}</p>
            <p className="text-lg font-semibold text-foreground tabular-nums">
              {t("shortStay.perDay", { price: formatINR(property.shortStayDailyPrice!).replace("₹", "") })}
            </p>
          </div>
        )}
        {showWeekly && (
          <div className="rounded-lg border border-amber-200/80 bg-background px-4 py-2.5">
            <p className="text-[11px] font-medium text-muted-foreground">{t("shortStay.weeklyOption")}</p>
            <p className="text-lg font-semibold text-foreground tabular-nums">
              {t("shortStay.perWeek", { price: formatINR(property.shortStayWeeklyPrice!).replace("₹", "") })}
            </p>
          </div>
        )}
      </div>

      {property.shortStayNotes?.trim() && (
        <p className="text-xs leading-relaxed text-secondary-text">
          {property.shortStayNotes.trim()}
        </p>
      )}
    </section>
  );
}

const WATER_KEYS: Record<string, string> = {
  RO: "safety.waterRO",
  CORPORATION_WATER: "safety.waterCorp",
  BOREWELL: "safety.waterBorewell",
  RO_AND_CORPORATION: "safety.waterROCorp",
  OTHER: "safety.waterOther",
};

const WATERLOGGING_KEYS: Record<string, string> = {
  NO_KNOWN_ISSUE: "safety.wlNone",
  OCCASIONAL: "safety.wlOccasional",
  REPORTED: "safety.wlReported",
};

export function PropertySafetySection({ property }: { property: Property }) {
  const { t } = useLanguage();
  const hasAny = hasSafetyInfo(property);

  const items: Array<{ key: string; icon: React.ReactNode; label: string; value: string }> = [];

  if (property.entranceCctv === "YES" || property.entranceCctv === "NO") {
    items.push({
      key: "cctv",
      icon: <Camera className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.cctv"),
      value: property.entranceCctv === "YES" ? t("safety.available") : t("safety.notAvailable"),
    });
  }
  if (property.securityGuard === "YES" || property.securityGuard === "NO") {
    items.push({
      key: "guard",
      icon: <Shield className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.guard"),
      value: property.securityGuard === "YES" ? t("safety.available") : t("safety.notAvailable"),
    });
  }
  if (property.streetLighting === "GOOD" || property.streetLighting === "LIMITED") {
    items.push({
      key: "light",
      icon: <Lightbulb className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.streetLighting"),
      value: property.streetLighting === "GOOD" ? t("safety.good") : t("safety.limited"),
    });
  }
  if (property.secureEntrance === "YES" || property.secureEntrance === "NO") {
    items.push({
      key: "entrance",
      icon: <DoorClosed className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.secureEntrance"),
      value: property.secureEntrance === "YES" ? t("safety.available") : t("safety.notAvailable"),
    });
  }
  if (property.drinkingWaterSource && WATER_KEYS[property.drinkingWaterSource]) {
    items.push({
      key: "water",
      icon: <Droplets className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.waterSource"),
      value: t(WATER_KEYS[property.drinkingWaterSource]),
    });
  }
  if (property.waterloggingStatus && WATERLOGGING_KEYS[property.waterloggingStatus]) {
    items.push({
      key: "waterlogging",
      icon: <CloudRain className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />,
      label: t("safety.waterlogging"),
      value: t(WATERLOGGING_KEYS[property.waterloggingStatus]),
    });
  }

  return (
    <section
      aria-labelledby="safety-heading"
      className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <h2 id="safety-heading" className="text-lg font-semibold text-foreground">
            {t("safety.title")}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-background px-2.5 py-0.5 text-[11px] font-medium text-secondary-text">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          {t("safety.ownerProvided")}
        </span>
      </div>

      {!hasAny || items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("safety.notProvidedBanner")}</p>
      ) : (
        <>
          <dl className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex items-start gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5"
              >
                <span className="mt-0.5">{item.icon}</span>
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-muted-foreground">{item.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-foreground break-words">
                    {item.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
          {property.waterloggingNotes?.trim() && (
            <p className="rounded-lg border border-border bg-background px-3 py-2 text-xs leading-relaxed text-secondary-text">
              {property.waterloggingNotes.trim()}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Compact read-only summary rendered inside /admin/verification
 * so administrators review Short-Stay, Safety/Water/Monsoon, and QR eligibility before approval.
 */
export function AdminTrustSummary({ property }: { property: Property }) {
  const shortStayActive = hasShortStayInfo(property);
  const qrEligible = isPropertyQrEligible(property);

  const shortStayParts: string[] = [];
  if (shortStayActive) {
    if (property.shortStayDailyAvailable && property.shortStayDailyPrice) {
      shortStayParts.push(`Daily: ₹${property.shortStayDailyPrice}/day`);
    }
    if (property.shortStayWeeklyAvailable && property.shortStayWeeklyPrice) {
      shortStayParts.push(`Weekly: ₹${property.shortStayWeeklyPrice}/week`);
    }
    if (property.shortStayMinimumNights) {
      shortStayParts.push(`Min: ${property.shortStayMinimumNights} nights`);
    }
  }

  return (
    <div className="grid gap-3 rounded-lg border border-border bg-surface/60 p-3.5 text-xs sm:grid-cols-3">
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">Short-Stay</p>
        <p className="text-secondary-text">
          {shortStayActive ? shortStayParts.join(" · ") : "Not Available"}
        </p>
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">Safety / Water / Monsoon</p>
        <p className="text-secondary-text">
          CCTV: {property.entranceCctv ?? "NOT_PROVIDED"} · Guard: {property.securityGuard ?? "NOT_PROVIDED"} · Light: {property.streetLighting ?? "NOT_PROVIDED"} · Water: {property.drinkingWaterSource ?? "NOT_PROVIDED"} · Rain: {property.waterloggingStatus ?? "NOT_PROVIDED"}
        </p>
        {property.waterloggingNotes?.trim() && (
          <p className="text-[11px] text-muted-foreground">Note: {property.waterloggingNotes}</p>
        )}
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground inline-flex items-center gap-1">
          <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          QR Eligibility
        </p>
        <p className={qrEligible ? "font-medium text-success" : "text-muted-foreground"}>
          {qrEligible ? "Eligible (Verified & Active)" : "Verify listing to enable QR"}
        </p>
      </div>
    </div>
  );
}
