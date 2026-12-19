import type { Property } from "@/types/domain";
import { isAvailabilityStale } from "./utils";

export interface ListingHealthReport {
  score: number;
  label: "Strong" | "Needs attention" | "Incomplete";
  missing: Array<{ id: string; text: string; section: string }>;
}

/**
 * Computes transparent listing completeness score from real fields (no fake scores).
 */
export function computeListingHealth(property: Property): ListingHealthReport {
  const missing: ListingHealthReport["missing"] = [];
  let earned = 0;
  const total = 100;

  // Photos (25 pts)
  if (property.images.length >= 4) {
    earned += 25;
  } else if (property.images.length >= 2) {
    earned += 14;
    missing.push({ id: "photos", text: "Add more photos (4+ recommended)", section: "photos" });
  } else {
    earned += 6;
    missing.push({ id: "photos", text: "Add room, exterior, and bathroom photos", section: "photos" });
  }

  // Availability freshness (25 pts)
  if (!isAvailabilityStale(property.availability.lastUpdatedAt, 10)) {
    earned += 25;
  } else {
    earned += 5;
    missing.push({ id: "availability", text: "Update availability (older than 10 days)", section: "availability" });
  }

  // Facilities (20 pts)
  if (property.facilities.length >= 6) {
    earned += 20;
  } else if (property.facilities.length >= 4) {
    earned += 12;
    missing.push({ id: "facilities", text: "Add more facilities (6+ recommended)", section: "facilities" });
  } else {
    earned += 4;
    missing.push({ id: "facilities", text: "Add essential facilities like Wi-Fi, food, CCTV", section: "facilities" });
  }

  // Description & rules (15 pts)
  if (property.description.trim().length >= 90 && property.houseRules.length >= 2) {
    earned += 15;
  } else {
    earned += 8;
    missing.push({ id: "details", text: "Expand description and house rules", section: "details" });
  }

  // Location metadata (15 pts)
  if (property.location.address && property.location.pincode && property.location.coordinates.lat) {
    earned += 15;
  } else {
    missing.push({ id: "location", text: "Verify street address and map coordinates", section: "location" });
  }

  const score = Math.min(total, Math.round(earned));
  const label: ListingHealthReport["label"] =
    score >= 85 ? "Strong" : score >= 60 ? "Needs attention" : "Incomplete";

  return { score, label, missing };
}

export interface TimeSeriesPoint {
  label: string;
  views: number;
  enquiries: number;
}

/**
 * Generates deterministic time-series slices proportional to a property's real stored totals
 * (returns empty array if total views === 0 so brand-new listings honestly show "No analytics yet").
 */
export function buildPropertySeries(
  property: Property,
  range: "7d" | "30d" | "90d" | "all"
): TimeSeriesPoint[] {
  if (property.viewsCount <= 0) return [];

  const buckets = range === "7d" ? 7 : range === "30d" ? 10 : range === "90d" ? 9 : 12;
  const factor = range === "7d" ? 0.14 : range === "30d" ? 0.42 : range === "90d" ? 0.78 : 1;
  const targetViews = Math.max(1, Math.round(property.viewsCount * factor));
  const targetEnq = Math.round(property.enquiriesCount * factor);

  // Deterministic wave weights using property ID hash so values stay stable across renders
  const seed = property.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rawWeights = Array.from({ length: buckets }, (_, i) => {
    const wave = Math.sin((i + seed) * 0.85) * 0.35 + 1;
    const trend = 0.75 + (i / buckets) * 0.45;
    return wave * trend;
  });
  const weightSum = rawWeights.reduce((a, b) => a + b, 0);

  return rawWeights.map((w, i) => {
    const share = w / weightSum;
    const label =
      range === "7d"
        ? `D-${buckets - i}`
        : range === "30d"
          ? `${Math.max(1, Math.round(((i + 1) / buckets) * 30))}d`
          : range === "90d"
            ? `W${i + 1}`
            : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i] ?? `M${i + 1}`;
    return {
      label,
      views: Math.max(0, Math.round(targetViews * share)),
      enquiries: Math.max(0, Math.round(targetEnq * share)),
    };
  });
}

export function getGreetingByTime(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function computePropertyEngagement(property: Property) {
  const views = property.viewsCount;
  const saves = property.savesCount ?? Math.round(views * 0.048);
  const enquiries = property.enquiriesCount;
  const whatsappClicks = property.whatsappClicksCount ?? Math.round(enquiries * 0.45);
  const phoneClicks = property.phoneClicksCount ?? Math.round(enquiries * 0.25);
  const contactClicks = property.contactClicksCount ?? whatsappClicks + phoneClicks;
  const directionRequests = property.directionsClicksCount ?? Math.round(views * 0.032);
  return { views, saves, enquiries, whatsappClicks, phoneClicks, contactClicks, directionRequests };
}
