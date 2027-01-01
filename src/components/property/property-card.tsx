"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Heart,
  MapPin,
  Star,
  BadgeCheck,
  Bus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Languages,
  Navigation,
  Utensils,
} from "lucide-react";
import type { Property } from "@/types/domain";
import { getStartingRent } from "@/lib/property-utils";
import {
  formatAllLanguagesText,
  formatApproxWalkPhrase,
  formatCardFoodLabel,
  formatCardLanguagesLabel,
  formatCurfewLabel,
  hasSafetyInfo,
  hasShortStayInfo,
} from "@/lib/property-features";
import { PropertyFeatureBadge } from "@/components/property/property-feature-badge";
import { FACILITY_MAP } from "@/data/facilities";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";
import { Badge } from "@/components/ui/badge";
import { AccommodationBadge } from "@/components/property/accommodation-badge";
import { PropertyImage } from "@/components/ui/property-image";
import { cn, formatINR, formatRelativeTime, isAvailabilityStale } from "@/lib/utils";
import { formatDistance } from "@/lib/distance";

interface PropertyCardProps {
  property: Property;
  distanceKm?: number | null;
  referenceLabel?: string;
  highlighted?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  compact?: boolean;
}

export function PropertyCard({
  property,
  distanceKm,
  referenceLabel,
  highlighted = false,
  onMouseEnter,
  onMouseLeave,
  compact = false,
}: PropertyCardProps) {
  const { savedIds, toggleSaved, session } = useMarketplace();
  const { t } = useLanguage();
  const isSaved = savedIds.includes(property.id);
  const isOwnListing = Boolean(
    session.isAuthenticated &&
      session.role === "owner" &&
      session.userId === property.ownerId
  );
  const [imgIndex, setImgIndex] = useState(0);

  const images = property.images.length > 0 ? property.images : [{ id: "fallback", url: "", alt: property.name, category: "room" as const }];
  const currentImage = images[imgIndex] ?? images[0];
  const startingRent = getStartingRent(property);
  const stale = isAvailabilityStale(property.availability.lastUpdatedAt);
  const primarySharing = property.rooms.reduce(
    (min, r) => (r.monthlyRent < min.monthlyRent ? r : min),
    property.rooms[0]
  );

  const distValue = distanceKm ?? property.nearbyColleges[0]?.distanceKm ?? null;
  const distRef = referenceLabel || property.nearbyColleges[0]?.shortName || "";

  const topFacilities = property.facilities.slice(0, 4).map((k) => FACILITY_MAP[k]?.shortLabel ?? k);
  const languageSummary = formatCardLanguagesLabel(property.languagesSpoken);
  const allLanguagesTooltip = formatAllLanguagesText(property.languagesSpoken);
  const foodSummary = formatCardFoodLabel(property);
  const curfewSummary = formatCurfewLabel(property.curfewTime);
  const walkSummary = formatApproxWalkPhrase(property.approxWalkTime);
  const hasLifestyleRow = Boolean(languageSummary || foodSummary || curfewSummary || walkSummary);
  const showShortStayBadge = hasShortStayInfo(property);
  const showSafetyBadge = hasSafetyInfo(property);
  const hasCardFeatureBadges = showShortStayBadge || showSafetyBadge;

  function prevImg(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setImgIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  }

  function nextImg(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setImgIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  }

  function handleToggleSave(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    toggleSaved(property.id);
  }

  const availabilityText =
    property.availability.status === "full"
      ? t("common.currentlyFull")
      : t("common.bedAvailable", { count: property.availability.availableBeds });

  return (
    <article
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-card transition-all duration-200",
        highlighted
          ? "border-primary ring-2 ring-primary/15 shadow-[var(--shadow-card-hover)]"
          : "border-border shadow-[var(--shadow-subtle)] hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
      )}
    >
      {/* Image area with carousel */}
      <div className={cn("relative overflow-hidden bg-muted", compact ? "aspect-[16/10]" : "aspect-[4/3]")}>
        <Link href={`/property/${property.id}`} className="block h-full w-full">
          <PropertyImage
            src={currentImage.url}
            alt={currentImage.alt || property.name}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
            className="transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex max-w-[calc(100%-4.25rem)] sm:max-w-[calc(100%-5.75rem)] flex-wrap gap-1.5">
          {property.verificationStatus === "verified" && (
            <Badge variant="solid-dark" className="gap-1">
              <BadgeCheck className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              {t("common.kovaiVerified")}
            </Badge>
          )}
          {property.isNew && <Badge variant="primary" className="bg-background/95 border-transparent">NEW</Badge>}
          {property.availability.status === "limited" && (
            <Badge variant="solid-warning">LIMITED AVAILABILITY</Badge>
          )}
        </div>

        {/* Save heart */}
        <button
          type="button"
          onClick={handleToggleSave}
          aria-label={isSaved ? `Remove ${property.name} from saved` : `Save ${property.name}`}
          aria-pressed={isSaved}
          className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 sm:h-8 sm:w-auto items-center justify-center gap-1 rounded-full bg-background/95 sm:px-2.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-[2px] transition hover:bg-background cursor-pointer"
        >
          <Heart
            className={cn("h-3.5 w-3.5 transition-colors", isSaved ? "fill-danger text-danger" : "text-slate-700")}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{isSaved ? t("common.saved") : t("common.save")}</span>
        </button>

        {/* Carousel controls */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImg}
              aria-label="Previous photo"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImg}
              aria-label="Next photo"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/35 via-slate-950/10 to-transparent"
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1">
              {images.slice(0, 5).map((img, i) => (
                <span
                  key={img.id}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    i === imgIndex ? "w-3.5 bg-white" : "w-1.5 bg-white/65"
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Card body — compact mobile rhythm */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <AccommodationBadge gender={property.gender} type={property.type} />
          {hasCardFeatureBadges && showShortStayBadge && (
            <PropertyFeatureBadge kind="short_stay" />
          )}
          {hasCardFeatureBadges && showSafetyBadge && (
            <PropertyFeatureBadge kind="safety" />
          )}
        </div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/property/${property.id}`}
              className="block truncate text-[15px] sm:text-base font-semibold tracking-tight leading-snug text-foreground hover:text-primary transition-colors"
            >
              {property.name}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{property.location.area}, {property.location.city}</span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            {property.rating !== null ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-surface border border-border px-1.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                {property.rating.toFixed(1)}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                {t("common.noReviewsYet")}
              </span>
            )}
          </div>
        </div>

        {/* Distance metadata */}
        {distValue !== null && distRef && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary-text">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Navigation className="h-3 w-3 text-primary shrink-0" aria-hidden="true" />
              {t("card.fromRef", { distance: formatDistance(distValue), ref: distRef })}
            </span>
          </div>
        )}

        {/* Price + sharing */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {startingRent > 0 ? (
              <>
                <span className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatINR(startingRent)}
                </span>
                <span className="text-xs font-medium text-muted-foreground"> {t("common.perMonth")}</span>
              </>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">{t("card.rentNotSpecified")}</span>
            )}
          </div>
          {primarySharing && (
            <span className="shrink-0 whitespace-nowrap rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary-text">
              {primarySharing.label}
            </span>
          )}
        </div>

        {/* Differentiating daily-life attributes — only real populated values */}
        {hasLifestyleRow && (
          <div className="mt-2.5 flex flex-col gap-1.5 border-t border-border/70 pt-2.5">
            {languageSummary && (
              <p
                title={allLanguagesTooltip ? `Languages spoken: ${allLanguagesTooltip}` : undefined}
                aria-label={allLanguagesTooltip ? `Languages spoken: ${allLanguagesTooltip}` : undefined}
                className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <Languages className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{languageSummary}</span>
              </p>
            )}
            {foodSummary && (
              <p className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-secondary-text">
                <Utensils className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{foodSummary}</span>
              </p>
            )}
            {(curfewSummary || walkSummary) && (
              <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-secondary-text">
                {curfewSummary && (
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">
                      {curfewSummary === "No curfew" ? t("property.noCurfew") : t("card.curfewSuffix", { time: curfewSummary })}
                    </span>
                  </span>
                )}
                {walkSummary && (
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <Bus className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{t("card.toBusStop", { walk: walkSummary })}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Facilities line */}
        {topFacilities.length > 0 && (
          <p className="mt-2 truncate text-[11px] text-muted-foreground">
            {topFacilities.join(" · ")}
          </p>
        )}

        {/* Freshness & stale warning */}
        {stale ? (
          <p className="mt-2 flex min-w-0 items-center gap-1 text-[11px] font-medium text-warning">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t("card.availabilityMayChange", {
                time: formatRelativeTime(property.updatedAt ?? property.availability.lastUpdatedAt),
              })}
            </span>
          </p>
        ) : (
          <p className="mt-2 flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t("common.updatedAgo", {
                time: formatRelativeTime(property.updatedAt ?? property.availability.lastUpdatedAt),
              })}
            </span>
          </p>
        )}

        {/* Footer row */}
        <div className="mt-auto pt-3.5">
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <span
              className={cn(
                "inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold",
                property.availability.status === "full"
                  ? "text-danger"
                  : property.availability.status === "limited"
                    ? "text-warning"
                    : "text-success"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  property.availability.status === "full"
                    ? "bg-danger"
                    : property.availability.status === "limited"
                      ? "bg-warning"
                      : "bg-success"
                )}
                aria-hidden="true"
              />
              <span className="truncate">{availabilityText}</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isOwnListing && (
                <Link
                  href={`/owner/properties/${property.id}/edit`}
                  className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-primary-border bg-primary-subtle px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                >
                  {t("common.edit")}
                </Link>
              )}
              <Link
                href={`/property/${property.id}`}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-border-strong bg-background px-3.5 text-xs font-semibold text-foreground hover:border-primary hover:bg-primary-subtle/50 hover:text-primary transition-colors"
              >
                {t("common.viewDetails")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
