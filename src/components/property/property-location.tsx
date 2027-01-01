"use client";

import dynamic from "next/dynamic";
import { ExternalLink, MapPin } from "lucide-react";
import type { Property } from "@/types/domain";
import { buttonStyles } from "@/components/ui/button";
import { buildGoogleMapsDirectionsUrl } from "@/lib/location-links";
import { useMarketplace } from "@/context/marketplace-context";
import { useLanguage } from "@/context/language-context";

const PropertyMap = dynamic(() => import("@/components/search/property-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-xl border border-border bg-muted text-sm text-muted-foreground">
      Loading map...
    </div>
  ),
});

export function PropertyLocation({ property }: { property: Property }) {
  const { trackPropertyEvent } = useMarketplace();
  const { t } = useLanguage();
  const directionsUrl = buildGoogleMapsDirectionsUrl(property.location.coordinates);

  return (
    <section aria-labelledby="location-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="location-heading" className="text-lg font-semibold text-foreground">
          {t("property.locationAndDirections")}
        </h2>
        <p className="flex items-start gap-1.5 text-sm text-secondary-text">
          <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            {property.location.address}, {property.location.area}, {property.location.city} —{" "}
            {property.location.pincode}
          </span>
        </p>
      </div>

      {directionsUrl ? (
        <>
          <PropertyMap
            properties={[property]}
            activePropertyId={property.id}
            focusCoords={property.location.coordinates}
            heightClass="h-72"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-subtle)]">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {t("property.openInGoogleMaps")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("property.googleMapsHint")}
              </p>
            </div>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("property.getDirections")}
              onClick={() => trackPropertyEvent(property.id, "DIRECTIONS_CLICK")}
              className={buttonStyles(
                "primary",
                "lg",
                "w-full sm:w-auto shrink-0 gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              )}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{t("property.getDirections")}</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </a>
          </div>
        </>
      ) : (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-6 text-sm text-muted-foreground"
        >
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("property.locationUnavailable")}</span>
        </div>
      )}
    </section>
  );
}
