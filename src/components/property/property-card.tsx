"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Heart,
  MapPin,
  Star,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Navigation,
} from "lucide-react";
import type { Property } from "@/types/domain";
import { getStartingRent } from "@/lib/property-utils";
import { FACILITY_MAP } from "@/data/facilities";
import { useMarketplace } from "@/context/marketplace-context";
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
      ? "Currently full"
      : `${property.availability.availableBeds} ${property.availability.availableBeds === 1 ? "bed" : "beds"} available`;

  return (
    <article
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-card transition-all duration-150",
        highlighted
          ? "border-primary ring-2 ring-primary/15 shadow-[var(--shadow-card-hover)]"
          : "border-border hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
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
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {property.verificationStatus === "verified" && (
            <Badge variant="solid-dark" className="gap-1">
              <BadgeCheck className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              Kovai PG Verified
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
          className="absolute right-2.5 top-2.5 inline-flex h-8 items-center gap-1 rounded-full bg-background/95 px-2.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-background cursor-pointer"
        >
          <Heart
            className={cn("h-3.5 w-3.5 transition-colors", isSaved ? "fill-danger text-danger" : "text-slate-700")}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{isSaved ? "Saved" : "Save"}</span>
        </button>

        {/* Carousel controls */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImg}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImg}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 text-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1">
              {images.slice(0, 5).map((img, i) => (
                <span
                  key={img.id}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    i === imgIndex ? "w-3.5 bg-white" : "w-1.5 bg-white/60"
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Card body — compact mobile rhythm */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <AccommodationBadge gender={property.gender} type={property.type} />
        </div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/property/${property.id}`}
              className="block truncate text-[15px] font-semibold text-foreground hover:text-primary transition-colors"
            >
              {property.name}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{property.location.area}, {property.location.city}</span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            {property.rating !== null ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-surface border border-border px-1.5 py-0.5 text-xs font-semibold text-foreground">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                {property.rating.toFixed(1)}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                No reviews yet
              </span>
            )}
          </div>
        </div>

        {/* Distance metadata */}
        {distValue !== null && distRef && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary-text">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Navigation className="h-3 w-3 text-primary" aria-hidden="true" />
              {formatDistance(distValue)} from {distRef}
            </span>
          </div>
        )}

        {/* Price + sharing */}
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <div>
            {startingRent > 0 ? (
              <>
                <span className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
                  {formatINR(startingRent)}
                </span>
                <span className="text-xs text-muted-foreground"> / month</span>
              </>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">Rent not specified</span>
            )}
          </div>
          {primarySharing && (
            <span className="text-xs font-medium text-secondary-text">
              {primarySharing.label}
            </span>
          )}
        </div>

        {/* Facilities line */}
        {topFacilities.length > 0 && (
          <p className="mt-2 truncate text-xs text-muted-foreground">
            {topFacilities.join(" · ")}
          </p>
        )}

        {/* Freshness & stale warning */}
        {stale ? (
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-warning">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            Availability may have changed · Updated {formatRelativeTime(property.updatedAt ?? property.availability.lastUpdatedAt)}
          </p>
        ) : (
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
            Updated {formatRelativeTime(property.updatedAt ?? property.availability.lastUpdatedAt)}
          </p>
        )}

        {/* Footer row */}
        <div className="mt-auto pt-3.5">
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-semibold",
                property.availability.status === "full"
                  ? "text-danger"
                  : property.availability.status === "limited"
                    ? "text-warning"
                    : "text-success"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  property.availability.status === "full"
                    ? "bg-danger"
                    : property.availability.status === "limited"
                      ? "bg-warning"
                      : "bg-success"
                )}
                aria-hidden="true"
              />
              {availabilityText}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isOwnListing && (
                <Link
                  href={`/owner/properties/${property.id}/edit`}
                  className="rounded-lg border border-primary-border bg-primary-subtle px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
                >
                  Edit
                </Link>
              )}
              <Link
                href={`/property/${property.id}`}
                className="rounded-lg border border-border-strong bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
              >
                View Details
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
