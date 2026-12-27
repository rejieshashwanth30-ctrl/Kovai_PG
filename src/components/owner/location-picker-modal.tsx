"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { LocateFixed, MapPin, Search, X, Check } from "lucide-react";
import { COIMBATORE_CENTER, DEMO_COLLEGES } from "@/data/locations";
import type { LocationRecord } from "@/types/domain";
import { Button } from "@/components/ui/button";

export interface PickedLocation {
  lat: number;
  lng: number;
  source: "map" | "gps";
  label?: string;
}

interface SearchHit {
  id: string;
  label: string;
  lat: number;
  lng: number;
  kind: "locality" | "college" | "place";
}

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  initialCoords: { lat: number; lng: number };
  areaName: string;
  locations: LocationRecord[];
  onConfirm: (picked: PickedLocation) => void;
}

const MIN_LAT = 10.7;
const MAX_LAT = 11.35;
const MIN_LNG = 76.65;
const MAX_LNG = 77.3;

function isWithinCoimbatore(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= MIN_LAT &&
    lat <= MAX_LAT &&
    lng >= MIN_LNG &&
    lng <= MAX_LNG
  );
}

/**
 * Interactive Leaflet + OpenStreetMap pin picker for Owner property creation & editing.
 * Owners never need to type raw latitude/longitude coordinates.
 */
export default function LocationPickerModal({
  open,
  onClose,
  initialCoords,
  areaName,
  locations,
  onConfirm,
}: LocationPickerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const safeInitial = isWithinCoimbatore(initialCoords.lat, initialCoords.lng)
    ? initialCoords
    : COIMBATORE_CENTER;

  const [pin, setPin] = useState<{ lat: number; lng: number }>(safeInitial);
  const [source, setSource] = useState<"map" | "gps">("map");
  const [selectedLabel, setSelectedLabel] = useState<string>(areaName || "Coimbatore");
  const [query, setQuery] = useState("");
  const [remoteHits, setRemoteHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "info"; text: string } | null>(null);

  const movePinTo = (lat: number, lng: number, nextSource: "map" | "gps", label?: string) => {
    setPin({ lat, lng });
    setSource(nextSource);
    if (label) setSelectedLabel(label);
    setFeedback(null);
    const map = mapRef.current;
    const marker = markerRef.current;
    if (marker) marker.setLatLng([lat, lng]);
    if (map) map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true });
  };

  // Sync pin each time modal opens
  useEffect(() => {
    if (!open) return;
    const start = isWithinCoimbatore(initialCoords.lat, initialCoords.lng)
      ? initialCoords
      : COIMBATORE_CENTER;
    setPin(start);
    setSource("map");
    setSelectedLabel(areaName || "Coimbatore");
    setFeedback(null);
    setQuery("");
    setRemoteHits([]);
  }, [open, initialCoords.lat, initialCoords.lng, areaName]);

  // Mount Leaflet map only while modal is open
  useEffect(() => {
    if (!open || !containerRef.current || mapRef.current) return;

    const start = isWithinCoimbatore(initialCoords.lat, initialCoords.lng)
      ? initialCoords
      : COIMBATORE_CENTER;

    const map = L.map(containerRef.current, {
      center: [start.lat, start.lng],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: "kovai-picker-pin",
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#2442AD;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([start.lat, start.lng], {
      icon,
      draggable: true,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      if (!isWithinCoimbatore(pos.lat, pos.lng)) {
        setFeedback({
          type: "error",
          text: "Please keep the pin within Coimbatore service boundaries.",
        });
        marker.setLatLng([start.lat, start.lng]);
        return;
      }
      setPin({ lat: pos.lat, lng: pos.lng });
      setSource("map");
      setFeedback({ type: "info", text: "Pin moved. Tap Confirm Location to save." });
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      if (!isWithinCoimbatore(lat, lng)) {
        setFeedback({
          type: "error",
          text: "Please select a point within Coimbatore service boundaries.",
        });
        return;
      }
      marker.setLatLng([lat, lng]);
      setPin({ lat, lng });
      setSource("map");
      setFeedback({ type: "info", text: "Pin placed. Tap Confirm Location to save." });
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure tiles size correctly after modal transition
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open, initialCoords.lat, initialCoords.lng]);

  // Local instant matches (zero latency)
  const localHits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const locMatches: SearchHit[] = locations
      .filter((l) => l.active && (l.name.toLowerCase().includes(q) || l.pincode.includes(q)))
      .slice(0, 4)
      .map((l) => ({
        id: `loc-${l.id}`,
        label: `${l.name}, Coimbatore (${l.pincode})`,
        lat: l.coordinates.lat,
        lng: l.coordinates.lng,
        kind: "locality",
      }));
    const colMatches: SearchHit[] = DEMO_COLLEGES
      .filter((c) => c.shortName.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
      .slice(0, 3)
      .map((c) => ({
        id: `col-${c.id}`,
        label: `${c.shortName} — ${c.area}`,
        lat: c.coordinates.lat,
        lng: c.coordinates.lng,
        kind: "college",
      }));
    return [...locMatches, ...colMatches];
  }, [query, locations]);

  // Debounced server-side geocoding for arbitrary streets/landmarks
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 3) {
      setRemoteHits([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          results?: Array<{ id: string; label: string; lat: number; lng: number }>;
        };
        setRemoteHits(
          (json.results ?? []).map((r) => ({ ...r, kind: "place" as const }))
        );
      } catch {
        // Ignore abort / upstream failure — local matches + map drag remain available
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  function handleCurrentLocation() {
    if (gpsLoading) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFeedback({
        type: "error",
        text: "Location access is unavailable on this device. Drag or tap the map to place the pin.",
      });
      return;
    }
    setGpsLoading(true);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const { latitude, longitude } = pos.coords;
        if (!isWithinCoimbatore(latitude, longitude)) {
          setFeedback({
            type: "error",
            text: "Your current location is outside Coimbatore service bounds. Please pick your PG location on the map.",
          });
          return;
        }
        movePinTo(latitude, longitude, "gps", "Current GPS location");
      },
      (err) => {
        setGpsLoading(false);
        const text =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. You can still search an area or drag the pin on the map."
            : "Could not detect your location. Please search an area or tap the map.";
        setFeedback({ type: "error", text });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  if (!open) return null;

  const combinedHits = [...localHits, ...remoteHits].slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-foreground/50 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-picker-title"
    >
      <div className="flex h-[92vh] sm:h-[640px] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border bg-background shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-5">
          <div>
            <h2 id="location-picker-title" className="text-base font-semibold text-foreground">
              Pin Your Property Location
            </h2>
            <p className="text-xs text-muted-foreground">
              Tap anywhere on the map or drag the blue pin to the exact building gate.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-surface hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + GPS */}
        <div className="space-y-2 border-b border-border bg-surface/60 px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search area, street, or college in Coimbatore"
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
              {(combinedHits.length > 0 || searching) && query.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-[500] max-h-52 overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
                  {combinedHits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        movePinTo(hit.lat, hit.lng, "map", hit.label);
                        setQuery("");
                        setRemoteHits([]);
                      }}
                      className="flex w-full items-center gap-2.5 border-b border-border/60 px-3 py-2.5 text-left text-xs text-foreground last:border-b-0 hover:bg-surface cursor-pointer"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">{hit.label}</span>
                    </button>
                  ))}
                  {searching && (
                    <p className="px-3 py-2 text-xs text-muted-foreground">Searching Coimbatore…</p>
                  )}
                </div>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              loading={gpsLoading}
              disabled={gpsLoading}
              onClick={handleCurrentLocation}
              className="shrink-0 gap-1.5 text-xs"
            >
              <LocateFixed className="h-3.5 w-3.5 text-primary" />
              {gpsLoading ? "Locating..." : "Use My Current Location"}
            </Button>
          </div>

          {feedback && (
            <p
              role={feedback.type === "error" ? "alert" : "status"}
              className={
                feedback.type === "error"
                  ? "rounded-md border border-danger-border bg-danger-subtle px-2.5 py-1.5 text-xs text-danger"
                  : "rounded-md border border-primary-border bg-primary-subtle px-2.5 py-1.5 text-xs text-primary"
              }
            >
              {feedback.text}
            </p>
          )}
        </div>

        {/* Map */}
        <div className="relative flex-1 bg-muted">
          <div ref={containerRef} className="h-full w-full" aria-label="Property location picker map" />
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-border bg-background px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2 text-xs text-secondary-text min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success border border-success-border">
              <Check className="h-3.5 w-3.5" />
            </span>
            <span className="truncate font-medium text-foreground">
              Pin ready{selectedLabel ? ` — ${selectedLabel}` : ""}
            </span>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button
              type="button"
              size="md"
              onClick={() =>
                onConfirm({
                  lat: Number(pin.lat.toFixed(6)),
                  lng: Number(pin.lng.toFixed(6)),
                  source,
                  label: selectedLabel,
                })
              }
              className="flex-1 sm:flex-none"
            >
              Confirm Location
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
