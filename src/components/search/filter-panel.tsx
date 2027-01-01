"use client";

import React from "react";
import { MapPin } from "lucide-react";
import type {
  AccommodationType,
  FacilityKey,
  FoodFilterKey,
  GenderPreference,
  SearchFilters,
  SharingType,
  SpokenLanguage,
} from "@/types/domain";
import { DEMO_COLLEGES } from "@/data/locations";
import { FACILITIES } from "@/data/facilities";
import { FOOD_FILTER_OPTIONS, SPOKEN_LANGUAGES } from "@/lib/property-features";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface FilterPanelProps {
  filters: SearchFilters;
  onChange: (next: SearchFilters) => void;
  onReset: () => void;
  onUseCurrentLocation?: () => void;
}

const RENT_PRESETS = [
  { label: "Under ₹5,000", min: null, max: 5000 },
  { label: "₹5,000–₹7,000", min: 5000, max: 7000 },
  { label: "₹7,000–₹10,000", min: 7000, max: 10000 },
  { label: "₹10,000+", min: 10000, max: null },
];

const ACCOMMODATION_TYPES: AccommodationType[] = ["PG", "Hostel", "Private Room", "Shared Room"];
const SHARING_OPTIONS: Array<{ value: SharingType; label: string }> = [
  { value: 1, label: "Single" },
  { value: 2, label: "Double" },
  { value: 3, label: "Triple" },
  { value: 4, label: "4+ sharing" },
];
const GENDER_OPTIONS: Array<{ value: GenderPreference | ""; label: string }> = [
  { value: "", label: "All" },
  { value: "Boys", label: "Boys" },
  { value: "Girls", label: "Girls" },
  { value: "Unisex", label: "Mixed" },
];
const DISTANCE_OPTIONS = [1, 3, 5, 10];
const FILTER_FACILITIES: FacilityKey[] = [
  "food",
  "wifi",
  "cctv",
  "parking",
  "power_backup",
  "washing_machine",
  "attached_bathroom",
  "hot_water",
  "ac",
  "study_area",
];

function toggleItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

const FOOD_FILTER_KEYS: Record<FoodFilterKey, string> = {
  food_available: "filters.foodAvailable",
  vegetarian: "filters.vegetarian",
  non_vegetarian: "filters.nonVegetarian",
  self_cooking: "filters.selfCooking",
  north_indian: "filters.northIndian",
  south_indian: "filters.southIndian",
};

const SHARING_KEYS: Record<SharingType, string> = {
  1: "filters.single",
  2: "filters.double",
  3: "filters.triple",
  4: "filters.fourPlus",
};

const GENDER_KEYS: Record<string, string> = {
  "": "common.all",
  Boys: "common.boys",
  Girls: "common.girls",
  Unisex: "common.mixed",
};

const TYPE_KEYS: Record<AccommodationType, string> = {
  PG: "common.pg",
  Hostel: "common.hostel",
  "Private Room": "common.privateRoom",
  "Shared Room": "common.sharedRoom",
};

export function FilterPanel({
  filters,
  onChange,
  onReset,
  onUseCurrentLocation,
}: FilterPanelProps) {
  const { locations } = useMarketplace();
  const { t } = useLanguage();
  const activeLocations = locations.filter((l) => l.active);

  return (
    <div className="space-y-6">
      {/* Location */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.location")}</h3>
          {onUseCurrentLocation && (
            <button
              type="button"
              onClick={onUseCurrentLocation}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              <MapPin className="h-3 w-3" /> {t("filters.useCurrent")}
            </button>
          )}
        </div>
        <Select
          label={t("filters.areaLabel")}
          value={filters.area}
          onChange={(e) => onChange({ ...filters, area: e.target.value, collegeId: "" })}
        >
          <option value="">{t("filters.allAreas")}</option>
          {activeLocations.map((loc) => (
            <option key={loc.id} value={loc.name}>
              {loc.name}
            </option>
          ))}
        </Select>
        <Select
          label={t("filters.nearCollege")}
          value={filters.collegeId}
          onChange={(e) => onChange({ ...filters, collegeId: e.target.value, area: "" })}
        >
          <option value="">{t("filters.anyCollege")}</option>
          {DEMO_COLLEGES.map((col) => (
            <option key={col.id} value={col.id}>
              {col.shortName} — {col.area}
            </option>
          ))}
        </Select>
      </section>

      {/* Primary differentiator: Languages Spoken */}
      <section className="space-y-2 border-t border-border pt-5">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("filters.languagesSpoken")}
          </h3>
          <p className="text-[11px] text-muted-foreground">{t("filters.languagesHelper")}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SPOKEN_LANGUAGES.map((lang) => {
            const active = filters.languages.includes(lang.value);
            return (
              <button
                key={lang.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    ...filters,
                    languages: toggleItem<SpokenLanguage>(filters.languages, lang.value),
                  })
                }
                className={cn(
                  "min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Food */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          {t("filters.food")}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {FOOD_FILTER_OPTIONS.map((opt) => {
            const active = filters.foodFilters.includes(opt.value);
            return (
              <label
                key={opt.value}
                className="flex min-h-[38px] items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() =>
                    onChange({
                      ...filters,
                      foodFilters: toggleItem<FoodFilterKey>(filters.foodFilters, opt.value),
                    })
                  }
                  className="h-4 w-4 shrink-0 rounded accent-primary"
                />
                <span className="truncate">{t(FOOD_FILTER_KEYS[opt.value])}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Distance */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.distance")}</h3>
        <div className="grid grid-cols-2 gap-2">
          {DISTANCE_OPTIONS.map((km) => {
            const active = filters.maxDistanceKm === km;
            return (
              <button
                key={km}
                type="button"
                onClick={() => onChange({ ...filters, maxDistanceKm: active ? null : km })}
                className={cn(
                  "min-h-[40px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {t("filters.withinKm", { km })}
              </button>
            );
          })}
        </div>
      </section>

      {/* Rent */}
      <section className="space-y-3 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.monthlyRent")}</h3>
        <div className="flex flex-wrap gap-1.5">
          {RENT_PRESETS.map((preset) => {
            const active = filters.minRent === preset.min && filters.maxRent === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    minRent: active ? null : preset.min,
                    maxRent: active ? null : preset.max,
                  })
                }
                className={cn(
                  "min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            step={500}
            label={t("filters.minRent")}
            placeholder="e.g. 4000"
            value={filters.minRent ?? ""}
            onChange={(e) =>
              onChange({ ...filters, minRent: e.target.value ? Number(e.target.value) : null })
            }
          />
          <Input
            type="number"
            min={0}
            step={500}
            label={t("filters.maxRent")}
            placeholder="e.g. 9000"
            value={filters.maxRent ?? ""}
            onChange={(e) =>
              onChange({ ...filters, maxRent: e.target.value ? Number(e.target.value) : null })
            }
          />
        </div>
      </section>

      {/* Accommodation */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.accommodation")}</h3>
        <div className="flex flex-wrap gap-1.5">
          {ACCOMMODATION_TYPES.map((type) => {
            const active = filters.types.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => onChange({ ...filters, types: toggleItem(filters.types, type) })}
                className={cn(
                  "min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {t(TYPE_KEYS[type])}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sharing */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.sharing")}</h3>
        <div className="grid grid-cols-2 gap-2">
          {SHARING_OPTIONS.map((opt) => {
            const active = filters.sharing.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...filters, sharing: toggleItem(filters.sharing, opt.value) })}
                className={cn(
                  "min-h-[40px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {t(SHARING_KEYS[opt.value])}
              </button>
            );
          })}
        </div>
      </section>

      {/* Accommodation for */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.accommodationFor")}</h3>
        <div className="grid grid-cols-2 gap-2">
          {GENDER_OPTIONS.map((opt) => {
            const active = filters.gender === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onChange({ ...filters, gender: opt.value })}
                className={cn(
                  "min-h-[40px] rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary-subtle text-primary"
                    : "border-border bg-background text-secondary-text hover:border-border-strong"
                )}
              >
                {t(GENDER_KEYS[opt.value] ?? "common.all")}
              </button>
            );
          })}
        </div>
      </section>

      {/* Facilities */}
      <section className="space-y-2.5 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">{t("filters.facilities")}</h3>
        <div className="grid grid-cols-2 gap-2">
          {FILTER_FACILITIES.map((key) => {
            const meta = FACILITIES.find((f) => f.key === key);
            const active = filters.facilities.includes(key);
            return (
              <label
                key={key}
                className="flex min-h-[40px] items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-xs font-medium text-foreground hover:bg-surface cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() =>
                    onChange({ ...filters, facilities: toggleItem(filters.facilities, key) })
                  }
                  className="h-4 w-4 shrink-0 rounded accent-primary"
                />
                <span className="truncate">{meta?.shortLabel ?? key}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Availability & Verification */}
      <section className="space-y-3 border-t border-border pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          {t("filters.availabilityAndTrust")}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                availabilityFilter: filters.availabilityFilter === "available" ? "" : "available",
              })
            }
            className={cn(
              "rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
              filters.availabilityFilter === "available"
                ? "border-primary bg-primary-subtle text-primary"
                : "border-border bg-background text-secondary-text hover:border-border-strong"
            )}
          >
            {t("common.available")}
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...filters,
                availabilityFilter: filters.availabilityFilter === "limited" ? "" : "limited",
              })
            }
            className={cn(
              "rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
              filters.availabilityFilter === "limited"
                ? "border-primary bg-primary-subtle text-primary"
                : "border-border bg-background text-secondary-text hover:border-border-strong"
            )}
          >
            {t("common.limitedAvailability")}
          </button>
        </div>

        <label className="flex items-center justify-between rounded-lg border border-amber-200/90 bg-amber-50/45 px-3 py-2.5 text-sm cursor-pointer">
          <span className="font-medium text-foreground text-xs">{t("shortStay.filterLabel")}</span>
          <input
            type="checkbox"
            checked={filters.shortStayOnly}
            onChange={(e) => onChange({ ...filters, shortStayOnly: e.target.checked })}
            className="h-4 w-4 rounded accent-primary"
          />
        </label>

        <label className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2.5 text-sm cursor-pointer">
          <span className="font-medium text-foreground text-xs">{t("filters.verifiedPropertiesOnly")}</span>
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => onChange({ ...filters, verifiedOnly: e.target.checked })}
            className="h-4 w-4 rounded accent-primary"
          />
        </label>
      </section>

      <Button variant="outline" size="md" className="w-full" onClick={onReset}>
        {t("explore.resetAllFilters")}
      </Button>
    </div>
  );
}
