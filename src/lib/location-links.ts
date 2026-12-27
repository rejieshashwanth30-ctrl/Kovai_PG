/**
 * Builds a validated Google Maps external directions URL from a property's saved coordinates.
 * Never embeds private owner or student information — passes only public destination coordinates.
 * Returns null if coordinates are missing, non-finite, (0, 0), or outside valid WGS-84 bounds.
 */
export function buildGoogleMapsDirectionsUrl(
  coords: { lat?: unknown; lng?: unknown } | null | undefined
): string | null {
  if (!coords) return null;
  const { lat, lng } = coords;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;

  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
