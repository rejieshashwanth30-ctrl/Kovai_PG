"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Property } from "@/types/domain";
import { getPrimaryImage, getStartingRent } from "@/data/demo-properties";
import { COIMBATORE_CENTER } from "@/data/locations";
import { formatINR } from "@/lib/utils";
import { escapeHtml, sanitizeImageUrl } from "@/lib/security";

interface PropertyMapProps {
  properties: Property[];
  activePropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  focusCoords?: { lat: number; lng: number } | null;
  heightClass?: string;
}

/**
 * Interactive map adapter built with Leaflet + OpenStreetMap.
 * Abstracted behind clean props so Google Maps Platform or Mapbox can replace the renderer seamlessly.
 */
export default function PropertyMap({
  properties,
  activePropertyId = null,
  onSelectProperty,
  focusCoords = null,
  heightClass = "h-full min-h-[420px]",
}: PropertyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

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

    properties.forEach((property) => {
      const { lat, lng } = property.location.coordinates;
      bounds.push([lat, lng]);
      const rent = getStartingRent(property);
      const isActive = activePropertyId === property.id;
      const img = getPrimaryImage(property);

      const icon = L.divIcon({
        className: "kovai-price-marker",
        html: `<div class="kovai-price-pill ${isActive ? "is-active" : ""}">${formatINR(rent)}</div>`,
        iconSize: [72, 28],
        iconAnchor: [36, 14],
      });

      const marker = L.marker([lat, lng], { icon, zIndexOffset: isActive ? 900 : 100 });

      const safeName = escapeHtml(property.name);
      const safeArea = escapeHtml(property.location.area);
      const safeGender = escapeHtml(property.gender);
      const safeId = encodeURIComponent(property.id);
      const safeImg = escapeHtml(sanitizeImageUrl(img?.url));

      const popupHtml = `
        <div style="font-family: Inter, system-ui, sans-serif; background:#fff;">
          <a href="/property/${safeId}" style="display:block;text-decoration:none;color:inherit;">
            <div style="aspect-ratio:16/10;overflow:hidden;background:#f1f5f9;">
              <img src="${safeImg}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>
            <div style="padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:13px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${safeName}</strong>
              </div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">${safeArea}, Coimbatore · ${safeGender}</div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
                <span style="font-size:14px;font-weight:600;color:#2442ad;">${escapeHtml(formatINR(rent))}<span style="font-size:11px;font-weight:400;color:#64748b;">/mo</span></span>
                <span style="font-size:11px;font-weight:600;color:${property.availability.status === "full" ? "#b91c1c" : "#15803d"};">${property.availability.status === "full" ? "Full" : `${Number(property.availability.availableBeds)} beds`}</span>
              </div>
            </div>
          </a>
        </div>
      `;

      marker.bindPopup(popupHtml, { closeButton: true, offset: [0, -8] });
      marker.on("click", () => {
        onSelectProperty?.(property.id);
      });
      marker.addTo(layer);
    });

    if (focusCoords) {
      map.setView([focusCoords.lat, focusCoords.lng], 14, { animate: true });
    } else if (bounds.length > 0) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 14 });
    }
  }, [properties, activePropertyId, focusCoords, onSelectProperty]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-border ${heightClass}`}
      aria-label="Coimbatore property map"
    />
  );
}
