import type { Property } from "@/types/domain";
import { hasSafetyInfo, hasShortStayInfo } from "./property-features";
import { isAvailabilityStale } from "./utils";

export interface ListingHealthReport {
  score: number;
  label: "Strong" | "Needs attention" | "Incomplete";
  missing: Array<{ id: string; text: string; section: string }>;
}

/**
 * Computes transparent listing completeness score strictly from real stored fields.
 */
export function computeListingHealth(property: Property): ListingHealthReport {
  const missing: ListingHealthReport["missing"] = [];
  let earned = 0;

  if (property.images.length >= 4) {
    earned += 25;
  } else if (property.images.length >= 2) {
    earned += 14;
    missing.push({ id: "photos", text: "Add more photos (4+ recommended)", section: "photos" });
  } else {
    earned += 6;
    missing.push({ id: "photos", text: "Add room, exterior, and bathroom photos", section: "photos" });
  }

  if (!isAvailabilityStale(property.availability.lastUpdatedAt, 10)) {
    earned += 25;
  } else {
    earned += 5;
    missing.push({ id: "availability", text: "Update availability (older than 10 days)", section: "availability" });
  }

  if (property.facilities.length >= 6) {
    earned += 20;
  } else if (property.facilities.length >= 4) {
    earned += 12;
    missing.push({ id: "facilities", text: "Add more facilities (6+ recommended)", section: "facilities" });
  } else {
    earned += 4;
    missing.push({ id: "facilities", text: "Add essential facilities like Wi-Fi, food, CCTV", section: "facilities" });
  }

  if (property.description.trim().length >= 90 && property.houseRules.length >= 2) {
    earned += 15;
  } else {
    earned += 8;
    missing.push({ id: "details", text: "Expand description and house rules", section: "details" });
  }

  if (property.location.address && property.location.pincode && property.location.coordinates.lat) {
    earned += 15;
  } else {
    missing.push({ id: "location", text: "Verify street address and map coordinates", section: "location" });
  }

  // Transparent nudges for newly introduced optional parent-decision sections
  if (!hasSafetyInfo(property)) {
    missing.push({ id: "safety", text: "Safety & local reality information", section: "safety" });
  }
  if (!hasShortStayInfo(property)) {
    missing.push({ id: "short_stay", text: "Short-stay availability (if offered)", section: "short_stay" });
  }

  const score = Math.min(100, Math.round(earned));
  const label: ListingHealthReport["label"] =
    score >= 85 ? "Strong" : score >= 60 ? "Needs attention" : "Incomplete";

  return { score, label, missing };
}

export interface TimeSeriesPoint {
  label: string;
  views: number;
  enquiries: number;
}

export function getGreetingByTime(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Real stored engagement counts ONLY — NEVER multiplies views or invents fake analytics.
 */
export function computePropertyEngagement(property: Property) {
  const views = property.viewsCount ?? 0;
  const saves = property.savesCount ?? 0;
  const enquiries = property.enquiriesCount ?? 0;
  const whatsappClicks = property.whatsappClicksCount ?? 0;
  const phoneClicks = property.phoneClicksCount ?? 0;
  const contactClicks = property.contactClicksCount ?? 0;
  const directionRequests = property.directionsClicksCount ?? 0;
  return { views, saves, enquiries, whatsappClicks, phoneClicks, contactClicks, directionRequests };
}
