"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { LocateFixed } from "lucide-react";
import type { Property } from "@/types/domain";
import { getPrimaryImage, getStartingRent } from "@/lib/property-utils";
import { COIMBATORE_CENTER } from "@/data/locations";
import { formatINR } from "@/lib/utils";
import { escapeHtml, sanitizeImageUrl } from "@/lib/security";
import { formatDistance, haversineKm } from "@/lib/distance";
import { getGenderDisplayLabel } from "@/components/property/accommodation-badge";

interface PropertyMapProps {
  properties: Property[];
  activePropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  focusCoords?: { lat: number; lng: number } | null;
  userCoords?: { lat: number; lng: number } | null;
  onRequestCurrentLocation?: () => void;
  heightClass?: string;
}

/**
 * Interactive map adapter built with Leaflet + OpenStreetMap.
 * All marker popup content is HTML-escaped and sanitized; no private owner/student data is exposed.
 */
const MAX_MAP_MARKERS = 150;

export default function PropertyMap({
  properties,
  activePropertyId = null,
  onSelectProperty,
  focusCoords = null,
  userCoords = null,
  onRequestCurrentLocation,
  heightClass = "h-full min-h-[420px]",
}: PropertyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const lastViewportKeyRef = useRef<string>("");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: focusCoords ? [focusCoords.lat, focusCoords.lng] : [COIMBATORE_CENTER.lat, COIMBATORE_CENTER.lng],
      zoom: focusCoords ? 14 : 12,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const bounds: L.LatLngExpression[] = [];

    if (userCoords) {
      bounds.push([userCoords.lat, userCoords.lng]);
      L.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 8,
        fillColor: "#2442ad",
        color: "#ffffff",
        weight: 3,
        opacity: 1,
        fillOpacity: 1,
      })
        .bindPopup(`<div style="padding:8px 10px;font-size:12px;font-weight:600;color:#0f172a;">Your current location</div>`)
        .addTo(layer);
    }

    const visibleProperties = properties.slice(0, MAX_MAP_MARKERS);
    visibleProperties.forEach((property) => {
      const { lat, lng } = property.location.coordinates;
      bounds.push([lat, lng]);
      const rent = getStartingRent(property);
      const isActive = activePropertyId === property.id;
      const img = getPrimaryImage(property);

      const distText = userCoords
        ? `${formatDistance(haversineKm(property.location.coordinates, userCoords))} away`
        : property.nearbyColleges[0]
          ? `${formatDistance(property.nearbyColleges[0].distanceKm)} from ${property.nearbyColleges[0].shortName}`
          : "";

      const icon = L.divIcon({
        className: "kovai-price-marker",
        html: `<div class="kovai-price-pill ${isActive ? "is-active" : ""}">${escapeHtml(formatINR(rent))}</div>`,
        iconSize: [72, 28],
        iconAnchor: [36, 14],
      });

      const marker = L.marker([lat, lng], { icon, zIndexOffset: isActive ? 900 : 100 });

      const safeName = escapeHtml(property.name);
      const safeArea = escapeHtml(property.location.area);
      const safeGender = escapeHtml(`${getGenderDisplayLabel(property.gender)} · ${property.type}`);
      const safeDist = escapeHtml(distText);
      const safeId = encodeURIComponent(property.id);
      const safeImg = escapeHtml(sanitizeImageUrl(img?.url));
      const availLabel =
        property.availability.status === "full"
          ? "Full"
          : `${Number(property.availability.availableBeds)} ${property.availability.availableBeds === 1 ? "bed" : "beds"}`;

      const mediaHtml = safeImg
        ? `<img src="${safeImg}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
        : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:11px;font-weight:500;">No property image available</div>`;

      const popupHtml = `
        <div style="font-family: Inter, system-ui, sans-serif; background:#fff;">
          <div style="aspect-ratio:16/10;overflow:hidden;background:#f1f5f9;">
            ${mediaHtml}
          </div>
          <div style="padding:10px 12px;">
            <strong style="display:block;font-size:13px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${safeName}</strong>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${safeArea} · ${safeGender}${safeDist ? ` · ${safeDist}` : ""}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
              <span style="font-size:14px;font-weight:600;color:#2442ad;">${escapeHtml(formatINR(rent))}<span style="font-size:11px;font-weight:400;color:#64748b;">/mo</span></span>
              <span style="font-size:11px;font-weight:600;color:${property.availability.status === "full" ? "#b91c1c" : "#15803d"};">${availLabel}</span>
            </div>
            <a href="/property/${safeId}" style="display:block;margin-top:8px;text-align:center;border-radius:6px;background:#2442ad;color:#ffffff;font-size:11px;font-weight:600;padding:6px 10px;text-decoration:none;">View Property</a>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, { closeButton: true, offset: [0, -8] });
      marker.on("click", () => {
        onSelectProperty?.(property.id);
      });
      marker.addTo(layer);
    });

    // Only re-center/fitBounds when result set or explicit focus changes — NOT on card hover!
    const viewportKey = `${focusCoords?.lat ?? ""},${focusCoords?.lng ?? ""}|${userCoords?.lat ?? ""},${userCoords?.lng ?? ""}|${visibleProperties.map((p) => p.id).join(",")}`;
    if (lastViewportKeyRef.current !== viewportKey) {
      lastViewportKeyRef.current = viewportKey;
      if (focusCoords) {
        map.setView([focusCoords.lat, focusCoords.lng], 14, { animate: true });
      } else if (userCoords) {
        map.setView([userCoords.lat, userCoords.lng], 13, { animate: true });
      } else if (bounds.length > 0) {
        map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 14 });
      }
    }
  }, [properties, activePropertyId, focusCoords, userCoords, onSelectProperty]);

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-border ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" aria-label="Coimbatore property map" />
      {onRequestCurrentLocation && (
        <button
          type="button"
          onClick={onRequestCurrentLocation}
          className="absolute right-3 top-3 z-[400] inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-background px-3 text-xs font-semibold text-foreground shadow-sm hover:bg-surface cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Current Location
        </button>
      )}
    </div>
  );
}
