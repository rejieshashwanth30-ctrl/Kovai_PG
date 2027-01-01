"use client";

import {
  AlertCircle,
  Bike,
  Bus,
  ChevronDown,
  Clock,
  Footprints,
  Languages,
  Route,
  ShieldAlert,
  Sparkles,
  Users,
  Utensils,
  Zap,
  CalendarClock,
} from "lucide-react";
import type { Property } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/context/language-context";
import {
  SPOKEN_LANGUAGE_LABELS,
  getCommuteRows,
  getHouseRuleRows,
  getPropertyFoodSummary,
  getValidLanguages,
  isValidClockTime,
  normalizeClockTime,
  APPROX_WALK_TIME_LABELS,
} from "@/lib/property-features";

export function PropertyLanguagesSection({ property }: { property: Property }) {
  const { t } = useLanguage();
  const validLanguages = getValidLanguages(property.languagesSpoken);

  return (
    <section
      aria-labelledby="languages-heading"
      className="rounded-xl border border-primary-border/70 bg-primary-subtle/35 p-4 sm:p-5 space-y-3"
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 id="languages-heading" className="text-base font-semibold text-foreground">
            {t("property.languagesSpoken")}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("property.languagesSpokenSub")}
        </p>
      </div>
      {validLanguages.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("property.languagesNotProvided")}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {validLanguages.map((code) => (
            <span
              key={code}
              className="inline-flex items-center rounded-full border border-primary-border bg-background px-3 py-1 text-xs font-semibold text-primary"
            >
              {SPOKEN_LANGUAGE_LABELS[code]}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

const FOOD_TYPE_KEY: Record<string, string> = {
  SOUTH_INDIAN: "featuresLabels.southIndian",
  NORTH_INDIAN: "featuresLabels.northIndian",
};
const DIETARY_KEY: Record<string, string> = {
  VEGETARIAN: "featuresLabels.vegetarian",
  NON_VEGETARIAN: "featuresLabels.nonVegetarian",
};
const LAUNDRY_KEY: Record<string, string> = {
  WASHING_MACHINE: "featuresLabels.washingMachine",
  LAUNDRY_SERVICE: "featuresLabels.laundryService",
  SELF_LAUNDRY: "featuresLabels.selfLaundry",
  NOT_AVAILABLE: "featuresLabels.notAvailable",
};
const POWER_KEY: Record<string, string> = {
  FULL: "featuresLabels.powerFull",
  COMMON_AREA: "featuresLabels.powerCommon",
  PARTIAL: "featuresLabels.powerPartial",
  NONE: "featuresLabels.powerNone",
};
const PARKING_KEY: Record<string, string> = {
  COVERED: "featuresLabels.parkingCovered",
  OPEN: "featuresLabels.parkingOpen",
  LIMITED: "featuresLabels.parkingLimited",
  NONE: "featuresLabels.parkingNone",
};

export function PropertyFoodSection({ property }: { property: Property }) {
  const { t } = useLanguage();
  const food = getPropertyFoodSummary(property);
  const foodTypeLabels =
    food.foodAvailable === false
      ? []
      : (property.foodTypes ?? [])
          .map((code) => (FOOD_TYPE_KEY[code] ? t(FOOD_TYPE_KEY[code]) : null))
          .filter((v): v is string => Boolean(v));
  const dietaryLabels =
    food.foodAvailable === false
      ? []
      : (property.dietaryOptions ?? [])
          .map((code) => (DIETARY_KEY[code] ? t(DIETARY_KEY[code]) : null))
          .filter((v): v is string => Boolean(v));

  return (
    <section
      aria-labelledby="food-details-heading"
      className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-[var(--shadow-subtle)] space-y-3"
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <Utensils className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 id="food-details-heading" className="text-base font-semibold text-foreground">
            {t("property.foodAndCooking")}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("property.foodAndCookingSub")}
        </p>
      </div>
      {!food.hasAnyData ? (
        <p className="text-xs text-muted-foreground">{t("property.foodNotProvidedInfo")}</p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            {food.foodAvailable === true && (
              <Badge variant="success">{t("property.foodProvided")}</Badge>
            )}
            {food.foodAvailable === false && (
              <Badge variant="neutral">{t("property.foodNotProvided")}</Badge>
            )}
            {foodTypeLabels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground"
              >
                {label}
              </span>
            ))}
            {dietaryLabels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground"
              >
                {label}
              </span>
            ))}
            {food.selfCookingAllowed === true && (
              <span className="inline-flex items-center rounded-full border border-primary-border bg-primary-subtle px-3 py-1 text-xs font-medium text-primary">
                {t("property.selfCookingAllowed")}
              </span>
            )}
            {food.kitchenAvailable === true && (
              <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground">
                {t("property.kitchenAvailable")}
              </span>
            )}
          </div>
          {food.selfCookingAllowed === false && food.kitchenAvailable === false && food.foodAvailable === false && (
            <p className="text-xs text-muted-foreground">
              {t("property.noMealsOrKitchen")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

const HOUSE_RULE_ICONS: Record<string, React.ReactNode> = {
  curfew: <Clock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  visitors: <Users className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  notice: <CalendarClock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  laundry: <Sparkles className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  power: <Zap className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
};

export function PropertyHouseRulesSection({ property }: { property: Property }) {
  const { t } = useLanguage();
  const rows: Array<{ key: string; label: string; value: string }> = [];

  if (property.curfewTime?.trim()) {
    if (property.curfewTime.trim().toUpperCase() === "NO_CURFEW") {
      rows.push({ key: "curfew", label: t("property.gateCurfew"), value: t("property.noCurfew") });
    } else if (isValidClockTime(property.curfewTime)) {
      rows.push({
        key: "curfew",
        label: t("property.gateCurfew"),
        value: normalizeClockTime(property.curfewTime),
      });
    }
  }

  if (property.visitorPolicy === "ALLOWED") {
    rows.push({ key: "visitors", label: t("property.visitors"), value: t("featuresLabels.visitorsAllowed") });
  } else if (property.visitorPolicy === "NOT_ALLOWED") {
    rows.push({ key: "visitors", label: t("property.visitors"), value: t("featuresLabels.visitorsNotAllowed") });
  } else if (property.visitorPolicy === "FAMILY_ONLY") {
    rows.push({ key: "visitors", label: t("property.visitors"), value: t("featuresLabels.visitorsFamilyOnly") });
  } else if (property.visitorPolicy === "ALLOWED_UNTIL") {
    const cleanTime = property.visitorTime && isValidClockTime(property.visitorTime) ? normalizeClockTime(property.visitorTime) : null;
    rows.push({
      key: "visitors",
      label: t("property.visitors"),
      value: cleanTime ? t("featuresLabels.visitorsUntil", { time: cleanTime }) : t("featuresLabels.visitorsAllowed"),
    });
  }

  if (
    typeof property.noticePeriodDays === "number" &&
    Number.isFinite(property.noticePeriodDays) &&
    property.noticePeriodDays >= 0
  ) {
    rows.push({
      key: "notice",
      label: t("property.noticePeriod"),
      value:
        property.noticePeriodDays === 0
          ? t("property.noNotice")
          : t("property.daysCount", { count: property.noticePeriodDays }),
    });
  }

  if (property.laundryOptions && property.laundryOptions.length > 0) {
    const labels = Array.from(new Set(property.laundryOptions))
      .map((opt) => (LAUNDRY_KEY[opt] ? t(LAUNDRY_KEY[opt]) : null))
      .filter((v): v is string => Boolean(v));
    if (labels.length > 0) {
      rows.push({ key: "laundry", label: t("property.laundry"), value: labels.join(", ") });
    }
  }

  if (property.powerBackup && POWER_KEY[property.powerBackup]) {
    rows.push({ key: "power", label: t("property.powerBackup"), value: t(POWER_KEY[property.powerBackup]) });
  }

  const extraRules = (property.houseRules ?? []).filter((r) => Boolean(r?.trim()));
  if (rows.length === 0 && extraRules.length === 0) return null;

  const summaryPreview = rows
    .slice(0, 3)
    .map((r) => r.value)
    .join(" · ");

  const cardBody = (
    <div className="space-y-4">
      {rows.length > 0 && (
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-start gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3"
            >
              <span className="mt-0.5">{HOUSE_RULE_ICONS[row.key] ?? <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />}</span>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-muted-foreground">{row.label}</dt>
                <dd className="mt-0.5 text-sm font-semibold text-foreground break-words">
                  {row.value}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      )}
      {extraRules.length > 0 && (
        <ul className="space-y-2 border-t border-border pt-3 text-sm text-secondary-text">
          {extraRules.map((rule) => (
            <li key={rule} className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <section aria-labelledby="house-rules-heading" className="space-y-3">
      {/* Mobile: compact collapsible accordion to preserve approved mobile rhythm */}
      <details className="group md:hidden rounded-xl border border-border bg-card shadow-[var(--shadow-subtle)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">{t("property.houseRules")}</h2>
            {summaryPreview && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{summaryPreview}</p>
            )}
          </div>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="border-t border-border px-4 pb-4 pt-3">{cardBody}</div>
      </details>

      {/* Desktop: clean expanded card */}
      <div className="hidden md:block space-y-3">
        <h2 id="house-rules-heading" className="text-lg font-semibold text-foreground">
          {t("property.houseRules")}
        </h2>
        <div className="rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-subtle)]">
          {cardBody}
        </div>
      </div>
    </section>
  );
}

const COMMUTE_ICONS: Record<string, React.ReactNode> = {
  mainRoad: <Route className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  busStop: <Bus className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  walk: <Footprints className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
  parking: <Bike className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />,
};

export function PropertyGettingAroundSection({ property }: { property: Property }) {
  const { t } = useLanguage();
  const rows: Array<{ key: string; label: string; value: string }> = [];

  if (property.nearestMainRoad?.trim()) {
    rows.push({
      key: "mainRoad",
      label: t("property.nearestMainRoad"),
      value: property.nearestMainRoad.trim(),
    });
  }
  if (property.nearestBusStop?.trim()) {
    rows.push({
      key: "busStop",
      label: t("property.nearestBusStop"),
      value: property.nearestBusStop.trim(),
    });
  }
  if (property.approxWalkTime && property.approxWalkTime in APPROX_WALK_TIME_LABELS) {
    const walkText =
      property.approxWalkTime === "UNDER_5"
        ? t("featuresLabels.walkUnder5")
        : t("featuresLabels.walkApprox", { range: APPROX_WALK_TIME_LABELS[property.approxWalkTime] });
    rows.push({ key: "walk", label: t("property.walkingTime"), value: walkText });
  }
  if (property.twoWheelerParking && PARKING_KEY[property.twoWheelerParking]) {
    rows.push({
      key: "parking",
      label: t("property.twoWheelerParking"),
      value: t(PARKING_KEY[property.twoWheelerParking]),
    });
  }

  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="getting-around-heading" className="space-y-3">
      <div className="space-y-0.5">
        <h2 id="getting-around-heading" className="text-lg font-semibold text-foreground">
          {t("property.gettingAround")}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("property.gettingAroundSub")}
        </p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-[var(--shadow-subtle)]">
        {rows.map((row) => (
          <div key={row.key} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface">
              {COMMUTE_ICONS[row.key] ?? <Route className="h-4 w-4 text-primary" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium text-muted-foreground">{row.label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-foreground break-words">
                {row.value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Compact read-only discovery summary rendered inside /admin/verification
 * so administrators review Languages, Food, House Rules, and Commute before approval.
 */
export function AdminDiscoverySummary({ property }: { property: Property }) {
  const languages = getValidLanguages(property.languagesSpoken).map((c) => SPOKEN_LANGUAGE_LABELS[c]);
  const food = getPropertyFoodSummary(property);
  const houseRows = getHouseRuleRows(property);
  const commuteRows = getCommuteRows(property);

  const foodLabel =
    food.foodAvailable === false
      ? "Food not provided"
      : food.foodAvailable === true
        ? ["Food provided", ...food.foodTypes, ...food.dietaryOptions].join(" · ")
        : food.hasAnyData
          ? [...food.foodTypes, ...food.dietaryOptions].join(" · ") || "Not specified"
          : "Not provided";
  const foodExtras = [
    food.selfCookingAllowed === true ? "Self cooking" : null,
    food.kitchenAvailable === true ? "Kitchen" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="grid gap-3 rounded-lg border border-border bg-surface/60 p-3.5 text-xs sm:grid-cols-2">
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">Languages Spoken</p>
        <p className="text-secondary-text">
          {languages.length > 0 ? languages.join(", ") : "Not provided"}
        </p>
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">Food &amp; Cooking</p>
        <p className="text-secondary-text">
          {foodLabel}
          {foodExtras ? ` · ${foodExtras}` : ""}
        </p>
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">House Rules</p>
        <p className="text-secondary-text">
          {houseRows.length > 0
            ? houseRows.map((r) => `${r.label}: ${r.value}`).join(" · ")
            : "Not provided"}
        </p>
      </div>
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">Getting Around</p>
        <p className="text-secondary-text">
          {commuteRows.length > 0
            ? commuteRows.map((r) => `${r.label}: ${r.value}`).join(" · ")
            : "Not provided"}
        </p>
      </div>
    </div>
  );
}
