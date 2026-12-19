"use client";

import dynamic from "next/dynamic";
import { ExternalLink, MapPin } from "lucide-react";
import type { Property } from "@/types/domain";
import { buttonStyles } from "@/components/ui/button";
import { useMarketplace } from "@/context/marketplace-context";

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
  const { lat, lng } = property.location.coordinates;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <section aria-labelledby="location-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 id="location-heading" className="text-lg font-semibold text-foreground">
            Location & Directions
          </h2>
          <p className="flex items-start gap-1.5 text-sm text-secondary-text">
            <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              {property.location.address}, {property.location.area}, {property.location.city} —{" "}
              {property.location.pincode}
            </span>
          </p>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackPropertyEvent(property.id, "DIRECTIONS_CLICK")}
          className={buttonStyles("outline", "sm", "shrink-0 h-9 px-3.5")}
        >
          Get Directions
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <PropertyMap
        properties={[property]}
        activePropertyId={property.id}
        focusCoords={property.location.coordinates}
        heightClass="h-72"
      />
      <p className="text-xs text-muted-foreground">
        Approximate map pin shown using demo coordinates ({lat.toFixed(4)}, {lng.toFixed(4)}). Exact landmark directions are shared by the owner prior to visit.
      </p>
    </section>
  );
}
