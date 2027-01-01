"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  SlidersHorizontal,
  Map as MapIcon,
  List,
  X,
  SearchX,
  BadgeCheck,
  GraduationCap,
  ChevronDown,
} from "lucide-react";
import type { SearchFilters } from "@/types/domain";
import {
  DEFAULT_FILTERS,
  countActiveFilters,
  filterAndSortProperties,
  type SearchSuggestion,
} from "@/lib/search";
import { DEMO_COLLEGES } from "@/data/locations";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { LocationSearch } from "@/components/search/location-search";
import { FilterPanel } from "@/components/search/filter-panel";
import { PropertyCard } from "@/components/property/property-card";
import { PropertyCardSkeleton } from "@/components/ui/skeleton";
import { Drawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { cn } from "@/lib/utils";
import { toGenderCategoryCode } from "@/components/property/accommodation-badge";
import { SPOKEN_LANGUAGES, SPOKEN_LANGUAGE_CODES } from "@/lib/property-features";
import type { FoodFilterKey, Property, SpokenLanguage } from "@/types/domain";

const VALID_FOOD_FILTER_KEYS = new Set<string>([
  "food_available",
  "vegetarian",
  "non_vegetarian",
  "self_cooking",
  "north_indian",
  "south_indian",
]);

const PropertyMap = dynamic(() => import("@/components/search/property-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[420px] w-full items-center justify-center rounded-xl border border-border bg-muted text-sm text-muted-foreground">
      Loading Coimbatore map...
    </div>
  ),
});

export function ExploreClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    properties,
    locations,
    marketplaceLoading,
    marketplaceError,
    retryMarketplace,
    trackPropertyEvent,
    showToast,
  } = useMarketplace();
  const { t } = useLanguage();
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationMessage, setLocationMessage] = useState<string>("");
  const [serverGenderProperties, setServerGenderProperties] = useState<Property[] | null>(null);
  const genderCacheRef = useRef<Map<string, Property[]>>(new Map());

  const [filters, setFilters] = useState<SearchFilters>(() => {
    const q = searchParams.get("q") ?? "";
    const area = searchParams.get("area") ?? "";
    const collegeId = searchParams.get("college") ?? "";
    const distParam = searchParams.get("distance");
    const maxDistanceKm = distParam ? Number(distParam) : null;
    const verifiedOnly = searchParams.get("verified") === "true";
    const langParam = (searchParams.get("language") ?? "").toUpperCase();
    const languages = langParam
      ? langParam
          .split(",")
          .map((s) => s.trim())
          .filter((s): s is SpokenLanguage =>
            (SPOKEN_LANGUAGE_CODES as readonly string[]).includes(s)
          )
      : [];
    const foodParam = (searchParams.get("food") ?? "").toLowerCase();
    const foodFilters = foodParam
      ? foodParam
          .split(",")
          .map((s) => s.trim())
          .filter((s): s is FoodFilterKey => VALID_FOOD_FILTER_KEYS.has(s))
      : [];
    const genderParam = (searchParams.get("gender") ?? "").toUpperCase();
    const gender: SearchFilters["gender"] =
      genderParam === "BOYS"
        ? "Boys"
        : genderParam === "GIRLS"
          ? "Girls"
          : genderParam === "MIXED" || genderParam === "UNISEX"
            ? "Unisex"
            : "";
    const sortParam = searchParams.get("sort");
    const sortBy: SearchFilters["sortBy"] =
      sortParam === "distance" || sortParam === "rent_asc" || sortParam === "rent_desc" || sortParam === "updated" || sortParam === "rating"
        ? sortParam
        : collegeId
          ? "distance"
          : "recommended";
    return {
      ...DEFAULT_FILTERS,
      query: q,
      area,
      collegeId,
      gender,
      languages,
      foodFilters,
      maxDistanceKm: Number.isFinite(maxDistanceKm) ? maxDistanceKm : null,
      verifiedOnly,
      sortBy,
    };
  });

  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);
  const [showMapDesktop, setShowMapDesktop] = useState(true);
  const [activePropertyId, setActivePropertyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync URL params when navigating between chips/header links (including Languages & Food)
  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    const area = searchParams.get("area") ?? "";
    const collegeId = searchParams.get("college") ?? "";
    const distParam = searchParams.get("distance");
    const maxDistanceKm = distParam ? Number(distParam) : null;
    const langParam = searchParams.get("language");
    const foodParam = searchParams.get("food");
    const genderParam = searchParams.get("gender");

    setFilters((prev) => {
      const nextLanguages =
        langParam !== null
          ? langParam
              .toUpperCase()
              .split(",")
              .map((s) => s.trim())
              .filter((s): s is SpokenLanguage =>
                (SPOKEN_LANGUAGE_CODES as readonly string[]).includes(s)
              )
          : prev.languages;
      const nextFoodFilters =
        foodParam !== null
          ? foodParam
              .toLowerCase()
              .split(",")
              .map((s) => s.trim())
              .filter((s): s is FoodFilterKey => VALID_FOOD_FILTER_KEYS.has(s))
          : prev.foodFilters;
      const nextGender: SearchFilters["gender"] =
        genderParam !== null
          ? genderParam.toUpperCase() === "BOYS"
            ? "Boys"
            : genderParam.toUpperCase() === "GIRLS"
              ? "Girls"
              : genderParam.toUpperCase() === "MIXED" || genderParam.toUpperCase() === "UNISEX"
                ? "Unisex"
                : ""
          : prev.gender;

      return {
        ...prev,
        query: q,
        area,
        collegeId,
        gender: nextGender,
        languages: nextLanguages,
        foodFilters: nextFoodFilters,
        maxDistanceKm: Number.isFinite(maxDistanceKm) ? maxDistanceKm : prev.maxDistanceKm,
      };
    });
  }, [searchParams]);

  function applyFilters(next: SearchFilters) {
    setLoading(true);
    setFilters(next);
    window.setTimeout(() => setLoading(false), 120);
  }

  function handleReset() {
    setUserCoords(null);
    setLocationMessage("");
    applyFilters(DEFAULT_FILTERS);
    router.replace("/explore", { scroll: false });
  }

  function handleSelectSuggestion(s: SearchSuggestion) {
    if (s.kind === "property" && s.propertyId) {
      router.push(`/property/${s.propertyId}`);
      return;
    }
    if (s.kind === "near_college" && s.collegeId) {
      applyFilters({
        ...filters,
        query: "",
        area: "",
        collegeId: s.collegeId,
        maxDistanceKm: 3,
      });
      return;
    }
    if (s.kind === "college" && s.collegeId) {
      applyFilters({
        ...filters,
        query: "",
        area: "",
        collegeId: s.collegeId,
        maxDistanceKm: null,
      });
      return;
    }
    if (s.kind === "area" && s.area) {
      applyFilters({
        ...filters,
        query: "",
        area: s.area,
        collegeId: "",
        maxDistanceKm: null,
      });
    }
  }

  function handleUseCurrentLocation() {
    setLocationMessage("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationMessage("Location access is unavailable. Search for a location manually instead.");
      showToast({
        title: "We couldn't access your location.",
        description: "Search for an area manually instead.",
        variant: "warning",
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setLocationMessage("");
        applyFilters({ ...filters, area: "", collegeId: "", sortBy: "distance" });
        showToast({
          title: "Location detected",
          description: "Showing PGs sorted by distance from your current location.",
          variant: "success",
        });
      },
      (geoErr) => {
        const message =
          geoErr.code === geoErr.PERMISSION_DENIED
            ? "Location access is unavailable. Search for a location manually instead."
            : geoErr.code === geoErr.TIMEOUT
              ? "Location request timed out. Search for an area manually instead."
              : "We couldn't access your location. Search for an area manually instead.";
        setLocationMessage(message);
        showToast({
          title: "We couldn't access your location.",
          description: "Search for an area manually instead.",
          variant: "warning",
        });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 }
    );
  }

  // Server-side gender filtering via /api/marketplace?gender=BOYS|GIRLS|MIXED (cached + abortable)
  useEffect(() => {
    if (!filters.gender) {
      setServerGenderProperties(null);
      return;
    }
    const code = toGenderCategoryCode(filters.gender);
    const cached = genderCacheRef.current.get(code);
    if (cached) {
      setServerGenderProperties(cached);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/marketplace?gender=${encodeURIComponent(code)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { properties?: Property[] } | null) => {
        if (json?.properties) {
          genderCacheRef.current.set(code, json.properties);
          setServerGenderProperties(json.properties);
        }
      })
      .catch(() => {
        // Ignore abort / transient error — client catalog fallback remains intact
      });
    return () => {
      controller.abort();
    };
  }, [filters.gender]);

  const activeCatalog = filters.gender && serverGenderProperties ? serverGenderProperties : properties;

  const results = useMemo(
    () => filterAndSortProperties(activeCatalog, filters, DEMO_COLLEGES, locations, userCoords),
    [activeCatalog, filters, locations, userCoords]
  );

  const activeCount = countActiveFilters(filters);
  const selectedCollege = filters.collegeId
    ? DEMO_COLLEGES.find((c) => c.id === filters.collegeId)
    : undefined;
  const selectedLocation = filters.area
    ? locations.find((l) => l.name.toLowerCase() === filters.area.toLowerCase())
    : undefined;

  const heading = selectedCollege
    ? t("explore.headingCollege", { college: selectedCollege.shortName })
    : filters.area
      ? t("explore.headingArea", { area: filters.area })
      : filters.query
        ? t("explore.headingQuery", { query: filters.query })
        : t("explore.headingDefault");

  const focusCoords = selectedCollege?.coordinates ?? selectedLocation?.coordinates ?? null;
  const hasScopedHeading = Boolean(selectedCollege || filters.area || filters.query);
  const mobileSortLabel =
    filters.sortBy === "distance"
      ? t("explore.sortShortDistance")
      : filters.sortBy === "rent_asc"
        ? t("explore.sortShortRentAsc")
        : filters.sortBy === "rent_desc"
          ? t("explore.sortShortRentDesc")
          : filters.sortBy === "updated"
            ? t("explore.sortShortUpdated")
            : filters.sortBy === "rating"
              ? t("explore.sortShortRating")
              : t("explore.sortShortRecommended");
  const activeLanguageLabel =
    filters.languages.length === 1
      ? SPOKEN_LANGUAGES.find((l) => l.value === filters.languages[0])?.label ?? filters.languages[0]
      : null;

  return (
    <div className="flex flex-col flex-1">
      {/* Top Search & Control Strip
          Mobile: Search & List/Map+Sort scroll away naturally; ONLY the compact single-row filter rail sticks below Header.
          Desktop (lg+): Unified sticky strip stays unchanged. */}
      <div className="contents lg:block lg:sticky lg:top-16 lg:z-30 lg:border-b lg:border-border lg:bg-background/95 lg:backdrop-blur-sm">
        <div className="contents lg:block lg:mx-auto lg:max-w-[1600px] lg:px-6 lg:py-3">
          <div className="contents lg:flex lg:flex-row lg:items-center lg:gap-3">
            {/* Search row — z-[35] keeps suggestions dropdown above sticky filter rail (z-30) */}
            <div className="relative z-[35] bg-background px-3 pt-2 pb-1 sm:px-6 lg:z-auto lg:bg-transparent lg:p-0 lg:w-full lg:max-w-lg lg:shrink-0">
              <LocationSearch
                size="md"
                initialQuery={selectedCollege?.shortName ?? filters.area ?? filters.query}
                onSelectSuggestion={handleSelectSuggestion}
                onSubmitQuery={(q) => applyFilters({ ...filters, query: q, area: "", collegeId: "" })}
                autoNavigate={false}
              />
            </div>

            {/* Horizontally scrollable compact filter chips — ONLY sticky bar on mobile */}
            <div className="sticky top-14 sm:top-16 z-30 border-b border-border bg-background/95 backdrop-blur-sm lg:static lg:border-0 lg:bg-transparent lg:backdrop-blur-none lg:flex-1 lg:min-w-0">
              <div
                role="region"
                aria-label="Explore filters"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-1.5 sm:px-6 lg:p-0 lg:gap-2 scroll-px-3 touch-pan-x after:content-[''] after:w-1.5 after:shrink-0 lg:after:hidden"
              >
                <Button
                  variant={activeCount > 0 ? "primary" : "outline"}
                  size="sm"
                  aria-expanded={filterDrawerOpen}
                  aria-label={
                    activeCount > 0
                      ? `${t("explore.filters")} (${activeCount})`
                      : t("explore.filters")
                  }
                  className="h-9 px-2.5 sm:px-3 shrink-0 rounded-lg text-xs whitespace-nowrap"
                  onClick={() => {
                    if (window.innerWidth < 1024) {
                      setFilterDrawerOpen(true);
                    } else {
                      setDesktopFiltersOpen((o) => !o);
                    }
                  }}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("explore.filters")}</span>
                  {activeCount > 0 && (
                    <span className="tabular-nums">({activeCount})</span>
                  )}
                </Button>

                <button
                  type="button"
                  aria-pressed={filters.verifiedOnly}
                  onClick={() => applyFilters({ ...filters, verifiedOnly: !filters.verifiedOnly })}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 sm:px-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                    filters.verifiedOnly
                      ? "border-success bg-success-subtle text-success"
                      : "border-border-strong bg-background text-foreground hover:bg-surface"
                  )}
                >
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="lg:hidden">{t("common.verified")}</span>
                  <span className="hidden lg:inline">{t("explore.verifiedOnly")}</span>
                </button>

                {/* Compact overlaid native select for My College */}
                <div
                  className={cn(
                    "relative inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 sm:px-3 text-xs font-medium transition-colors",
                    "focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-1",
                    filters.collegeId
                      ? "border-primary bg-primary-subtle text-primary"
                      : "border-border-strong bg-background text-foreground hover:bg-surface"
                  )}
                >
                  <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span aria-hidden="true" className="max-w-[128px] lg:max-w-none truncate whitespace-nowrap">
                    {selectedCollege ? (
                      <>
                        <span className="lg:hidden">{selectedCollege.shortName}</span>
                        <span className="hidden lg:inline">
                          {t("explore.myCollege", { college: selectedCollege.shortName })}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="lg:hidden">{t("explore.myCollegeShort")}</span>
                        <span className="hidden lg:inline">{t("explore.myCollegeSelect")}</span>
                      </>
                    )}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                  <select
                    aria-label={t("explore.myCollegeShort")}
                    value={filters.collegeId}
                    onChange={(e) => {
                      const nextCol = e.target.value;
                      applyFilters({
                        ...filters,
                        collegeId: nextCol,
                        area: nextCol ? "" : filters.area,
                        sortBy: nextCol ? "distance" : filters.sortBy,
                      });
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  >
                    <option value="">{t("explore.myCollegeSelect")}</option>
                    {DEMO_COLLEGES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {t("explore.myCollege", { college: c.shortName })}
                      </option>
                    ))}
                  </select>
                </div>

                {([
                  { value: "", key: "common.all" },
                  { value: "Boys", key: "common.boys" },
                  { value: "Girls", key: "common.girls" },
                  { value: "Unisex", key: "common.mixed" },
                ] as const).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={filters.gender === opt.value}
                    onClick={() => applyFilters({ ...filters, gender: opt.value })}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center rounded-lg border px-2.5 sm:px-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                      filters.gender === opt.value
                        ? "border-primary bg-primary-subtle text-primary"
                        : "border-border-strong bg-background text-foreground hover:bg-surface"
                    )}
                  >
                    {t(opt.key)}
                  </button>
                ))}

                {/* Compact overlaid native select for Language */}
                <div
                  className={cn(
                    "relative inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 sm:px-3 text-xs font-medium transition-colors",
                    "focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-1",
                    filters.languages.length > 0
                      ? "border-primary bg-primary-subtle text-primary"
                      : "border-border-strong bg-background text-foreground hover:bg-surface"
                  )}
                >
                  <span aria-hidden="true" className="max-w-[130px] lg:max-w-none truncate whitespace-nowrap">
                    {activeLanguageLabel
                      ? t("explore.languageItem", { language: activeLanguageLabel })
                      : filters.languages.length > 1
                        ? t("explore.languageCount", { count: filters.languages.length })
                        : t("explore.languageAny")}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                  <select
                    aria-label={t("filters.languagesSpoken")}
                    value={filters.languages.length === 1 ? filters.languages[0] : ""}
                    onChange={(e) => {
                      const val = e.target.value as SpokenLanguage | "";
                      applyFilters({
                        ...filters,
                        languages: val ? [val] : [],
                      });
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  >
                    <option value="">
                      {filters.languages.length > 1
                        ? t("explore.languageCount", { count: filters.languages.length })
                        : t("explore.languageAny")}
                    </option>
                    {SPOKEN_LANGUAGES.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {t("explore.languageItem", { language: lang.label })}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  aria-pressed={filters.shortStayOnly}
                  onClick={() => applyFilters({ ...filters, shortStayOnly: !filters.shortStayOnly })}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center rounded-lg border px-2.5 sm:px-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                    filters.shortStayOnly
                      ? "border-amber-300 bg-amber-50 text-amber-800"
                      : "border-border-strong bg-background text-foreground hover:bg-surface"
                  )}
                >
                  {t("shortStay.badge")}
                </button>

                <button
                  type="button"
                  aria-pressed={filters.foodFilters.includes("food_available")}
                  onClick={() =>
                    applyFilters({
                      ...filters,
                      foodFilters: filters.foodFilters.includes("food_available")
                        ? filters.foodFilters.filter((f) => f !== "food_available")
                        : [...filters.foodFilters, "food_available"],
                    })
                  }
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center rounded-lg border px-2.5 sm:px-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                    filters.foodFilters.includes("food_available")
                      ? "border-primary bg-primary-subtle text-primary"
                      : "border-border-strong bg-background text-foreground hover:bg-surface"
                  )}
                >
                  {t("explore.withFood")}
                </button>

                <div className="ml-auto hidden lg:flex items-center gap-2 shrink-0 pl-2">
                  <label htmlFor="kovai-sort" className="sr-only">
                    {t("explore.sortShortRecommended")}
                  </label>
                  <select
                    id="kovai-sort"
                    value={filters.sortBy}
                    onChange={(e) =>
                      applyFilters({
                        ...filters,
                        sortBy: e.target.value as SearchFilters["sortBy"],
                      })
                    }
                    className="h-9 rounded-lg border border-border-strong bg-background px-2.5 text-xs font-medium text-foreground cursor-pointer"
                  >
                    <option value="recommended">{t("explore.sortRecommended")}</option>
                    <option value="distance">{filters.collegeId ? t("explore.sortNearestCollege") : t("explore.sortDistance")}</option>
                    <option value="rent_asc">{t("explore.sortRentAsc")}</option>
                    <option value="rent_desc">{t("explore.sortRentDesc")}</option>
                    <option value="updated">{t("explore.sortUpdated")}</option>
                    <option value="rating">{t("explore.sortRating")}</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 px-3"
                    onClick={() => setShowMapDesktop((s) => !s)}
                  >
                    <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {showMapDesktop ? t("explore.hideMap") : t("explore.showMap")}
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile List | Map segmented control + compact Sort (scrolls away cleanly) */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-3 py-1.5 sm:px-6 lg:hidden">
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex shrink-0 rounded-lg border border-border bg-muted p-0.5"
            >
              <button
                type="button"
                aria-pressed={mobileView === "list"}
                onClick={() => setMobileView("list")}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                  mobileView === "list" ? "bg-background text-foreground shadow-sm" : "text-secondary-text"
                )}
              >
                <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("explore.listView")}</span>
              </button>
              <button
                type="button"
                aria-pressed={mobileView === "map"}
                onClick={() => {
                  setMobileView("map");
                  if (results[0]) trackPropertyEvent(results[0].property.id, "MAP_VIEW");
                }}
                className={cn(
                  "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                  mobileView === "map" ? "bg-background text-foreground shadow-sm" : "text-secondary-text"
                )}
              >
                <MapIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("explore.mapView")}</span>
              </button>
            </div>

            <div className="relative inline-flex h-9 min-w-0 max-w-[165px] items-center gap-1 rounded-lg border border-border-strong bg-background px-2.5 text-xs font-medium text-foreground focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-1">
              <span aria-hidden="true" className="truncate whitespace-nowrap">
                {mobileSortLabel}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
              <select
                aria-label="Sort results"
                value={filters.sortBy}
                onChange={(e) =>
                  applyFilters({
                    ...filters,
                    sortBy: e.target.value as SearchFilters["sortBy"],
                  })
                }
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="recommended">{t("explore.sortShortRecommended")}</option>
                <option value="distance">{t("explore.sortShortDistance")}</option>
                <option value="rent_asc">{t("explore.sortShortRentAsc")}</option>
                <option value="rent_desc">{t("explore.sortShortRentDesc")}</option>
                <option value="updated">{t("explore.sortShortUpdated")}</option>
                <option value="rating">{t("explore.sortShortRating")}</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 px-3 pt-2.5 pb-4 sm:px-6 lg:py-5 gap-6">
        {/* Desktop Left Sidebar Filters */}
        {desktopFiltersOpen && (
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-[148px] max-h-[calc(100vh-168px)] overflow-y-auto rounded-xl border border-border bg-background p-4 shadow-[var(--shadow-subtle)]">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Filters</h2>
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Clear ({activeCount})
                  </button>
                )}
              </div>
              <FilterPanel
                filters={filters}
                onChange={applyFilters}
                onReset={handleReset}
                onUseCurrentLocation={handleUseCurrentLocation}
              />
            </div>
          </aside>
        )}

        {/* Results Column */}
        <div
          className={cn(
            "min-w-0 flex-1",
            mobileView === "map" ? "hidden lg:block" : "block"
          )}
        >
          <div className="mb-2.5 lg:mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1
                className={cn(
                  "text-base lg:text-lg font-semibold tracking-tight text-foreground",
                  !hasScopedHeading && "sr-only lg:not-sr-only"
                )}
              >
                {heading}
              </h1>
              <p className="text-xs font-medium text-muted-foreground lg:font-normal">
                <span className="lg:hidden">{t("explore.resultsCount", { count: results.length })}</span>
                <span className="hidden lg:inline">{t("explore.showingCount", { count: results.length })}</span>
                {selectedCollege ? (
                  <span className="hidden lg:inline">
                    {` · ${t("explore.sortedByProximity", { college: selectedCollege.name })}`}
                  </span>
                ) : null}
              </p>
            </div>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-border cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" /> {t("explore.resetFilters")}
              </button>
            )}
          </div>

          {locationMessage && (
            <div role="status" className="mb-4 rounded-xl border border-warning-border bg-warning-subtle px-4 py-3 text-xs text-warning">
              {locationMessage}
            </div>
          )}

          {marketplaceError ? (
            <ErrorState description={marketplaceError} onRetry={() => void retryMarketplace()} />
          ) : marketplaceLoading || loading ? (
            <div
              className={cn(
                "grid gap-4 sm:grid-cols-2",
                showMapDesktop ? "xl:grid-cols-2" : "xl:grid-cols-3"
              )}
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <PropertyCardSkeleton key={idx} />
              ))}
            </div>
          ) : results.length === 0 ? (
            properties.length === 0 && activeCount === 0 && !filters.query ? (
              <EmptyState
                icon={<SearchX className="h-6 w-6" />}
                title="No PGs available yet"
                description="We're adding verified accommodation listings in Coimbatore. Please check back soon."
              />
            ) : (
              <EmptyState
                icon={<SearchX className="h-6 w-6" />}
                title={
                  filters.area
                    ? t("explore.noResultsArea", { area: filters.area })
                    : selectedCollege
                      ? t("explore.noResultsCollege", { college: selectedCollege.shortName })
                      : t("explore.noResults")
                }
                description={t("explore.tryAdjusting")}
                actionLabel={activeCount > 0 || userCoords || filters.query ? t("explore.resetAllFilters") : undefined}
                onAction={activeCount > 0 || userCoords || filters.query ? handleReset : undefined}
              />
            )
          ) : (
            <div
              className={cn(
                "grid gap-4 sm:grid-cols-2",
                showMapDesktop ? "xl:grid-cols-2" : "xl:grid-cols-3"
              )}
            >
              {results.map(({ property, distanceKm, referenceLabel }) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  distanceKm={distanceKm}
                  referenceLabel={referenceLabel}
                  highlighted={activePropertyId === property.id}
                  onMouseEnter={() => setActivePropertyId(property.id)}
                  onMouseLeave={() => setActivePropertyId(null)}
                  compact={showMapDesktop}
                />
              ))}
            </div>
          )}
        </div>

        {/* Desktop Right Sticky Map */}
        {showMapDesktop && (
          <div className="hidden lg:block w-[38%] xl:w-[40%] shrink-0">
            <div className="sticky top-[148px] h-[calc(100vh-168px)]">
              <PropertyMap
                properties={results.map((r) => r.property)}
                activePropertyId={activePropertyId}
                onSelectProperty={(id) => setActivePropertyId(id)}
                focusCoords={focusCoords}
                userCoords={userCoords}
                onRequestCurrentLocation={handleUseCurrentLocation}
                heightClass="h-full"
              />
            </div>
          </div>
        )}

        {/* Mobile Full-screen Map View */}
        {mobileView === "map" && (
          <div className="lg:hidden w-full h-[calc(100dvh-220px)] min-h-[360px]">
            <PropertyMap
              properties={results.map((r) => r.property)}
              activePropertyId={activePropertyId}
              onSelectProperty={(id) => setActivePropertyId(id)}
              focusCoords={focusCoords}
              userCoords={userCoords}
              onRequestCurrentLocation={handleUseCurrentLocation}
              heightClass="h-full"
            />
          </div>
        )}
      </div>

      {/* Mobile Filter Drawer */}
      <Drawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title={`${t("explore.filters")}${activeCount > 0 ? ` (${activeCount})` : ""}`}
        placement="bottom"
        footer={
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={handleReset}>
              {t("common.reset")}
            </Button>
            <Button className="flex-1" onClick={() => setFilterDrawerOpen(false)}>
              {t("explore.showPgsCount", { count: results.length })}
            </Button>
          </div>
        }
      >
        <FilterPanel
          filters={filters}
          onChange={applyFilters}
          onReset={handleReset}
          onUseCurrentLocation={handleUseCurrentLocation}
        />
      </Drawer>
    </div>
  );
}
