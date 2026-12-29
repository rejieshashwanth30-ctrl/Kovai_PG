import { requireActiveAccount } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { privateJson } from "@/lib/api-error";
import { getSiteUrl } from "@/lib/site-url";

interface NominatimHit {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
}

const MIN_LAT = 10.7;
const MAX_LAT = 11.35;
const MIN_LNG = 76.65;
const MAX_LNG = 77.3;

/**
 * Authenticated, rate-limited server-side Coimbatore geocoding proxy.
 * Uses OpenStreetMap Nominatim without exposing any keys or external calls in CSP.
 * Fails gracefully with an empty array if upstream is slow or unavailable.
 */
export async function GET(request: Request) {
  const limited = checkRateLimit(request, "geocode:search", 20, 60_000);
  if (limited) return limited;

  const auth = await requireActiveAccount(["owner", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") ?? "").trim();
  if (rawQuery.length < 2 || rawQuery.length > 120) {
    return privateJson({ results: [] });
  }

  try {
    const query = rawQuery.toLowerCase().includes("coimbatore")
      ? rawQuery
      : `${rawQuery}, Coimbatore, Tamil Nadu`;

    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("countrycodes", "in");
    url.searchParams.set("viewbox", `${MIN_LNG},${MAX_LAT},${MAX_LNG},${MIN_LAT}`);
    url.searchParams.set("bounded", "1");
    url.searchParams.set("limit", "6");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": `KovaiPG-LocationPicker/1.0 (+${getSiteUrl()})`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!res.ok) {
      return privateJson({ results: [] });
    }

    const hits = (await res.json()) as NominatimHit[];
    const results = (Array.isArray(hits) ? hits : [])
      .map((item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < MIN_LAT ||
          lat > MAX_LAT ||
          lng < MIN_LNG ||
          lng > MAX_LNG
        ) {
          return null;
        }
        const label = (item.display_name ?? "")
          .split(",")
          .slice(0, 3)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(", ");
        if (!label) return null;
        return {
          id: String(item.place_id ?? `${lat.toFixed(5)}-${lng.toFixed(5)}`),
          label,
          lat,
          lng,
        };
      })
      .filter((x): x is { id: string; label: string; lat: number; lng: number } => Boolean(x));

    return privateJson({ results });
  } catch {
    return privateJson({ results: [] });
  }
}
