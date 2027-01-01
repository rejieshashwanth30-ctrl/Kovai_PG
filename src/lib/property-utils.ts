import type { CollegeLandmark, Property, PropertyImage, Room, Student, VerificationStatus } from "@/types/domain";
import { haversineKm } from "./distance";

export function getVerificationMeta(status: VerificationStatus | string): {
  label: "Verified" | "Pending" | "Needs re-verification" | "Rejected";
  variant: "success" | "warning" | "danger";
} {
  switch (status) {
    case "verified":
      return { label: "Verified", variant: "success" };
    case "changes_requested":
      return { label: "Needs re-verification", variant: "warning" };
    case "rejected":
      return { label: "Rejected", variant: "danger" };
    default:
      return { label: "Pending", variant: "warning" };
  }
}

export function getStartingRent(property: Property): number {
  if (!property.rooms || property.rooms.length === 0) return 0;
  return Math.min(...property.rooms.map((r) => r.monthlyRent));
}

export function getPrimaryImage(property: Property): PropertyImage | undefined {
  return property.images.find((img) => img.isPrimary) ?? property.images[0];
}

export interface MonthlyCostLineItem {
  key: "rent" | "food" | "electricity" | "maintenance" | "other";
  label: string;
  status: "amount" | "included" | "not_specified";
  amount: number | null;
}

export interface MonthlyCostBreakdown {
  items: MonthlyCostLineItem[];
  estimatedMonthlyTotal: number;
  hasUnspecifiedCharges: boolean;
  securityDeposit: number;
}

/**
 * Transparent server-safe monthly cost calculation.
 * Never invents missing charges — unspecified items stay null and are clearly labeled.
 * One-time security deposit is strictly separated from recurring monthly costs.
 */
export function calculateMonthlyCost(
  property: Pick<
    Property,
    | "rooms"
    | "foodCharge"
    | "foodIncluded"
    | "electricityCharge"
    | "electricityIncluded"
    | "maintenanceCharge"
    | "maintenanceIncluded"
    | "otherMonthlyCharge"
    | "otherChargeLabel"
  >,
  selectedRoom?: Room
): MonthlyCostBreakdown {
  const room =
    selectedRoom ??
    (property.rooms.length > 0
      ? property.rooms.reduce((min, r) => (r.monthlyRent < min.monthlyRent ? r : min), property.rooms[0])
      : undefined);

  const baseRent = Math.max(0, Math.round(room?.monthlyRent ?? 0));
  const securityDeposit = Math.max(0, Math.round(room?.deposit ?? 0));

  const items: MonthlyCostLineItem[] = [
    { key: "rent", label: "Rent", status: "amount", amount: baseRent },
  ];

  const resolveCharge = (
    key: MonthlyCostLineItem["key"],
    label: string,
    charge?: number | null,
    included?: boolean
  ) => {
    if (included) {
      items.push({ key, label, status: "included", amount: 0 });
    } else if (typeof charge === "number" && Number.isFinite(charge) && charge >= 0) {
      items.push({ key, label, status: "amount", amount: Math.round(charge) });
    } else {
      items.push({ key, label, status: "not_specified", amount: null });
    }
  };

  resolveCharge("food", "Food", property.foodCharge, property.foodIncluded);
  resolveCharge("electricity", "Electricity", property.electricityCharge, property.electricityIncluded);
  resolveCharge("maintenance", "Maintenance", property.maintenanceCharge, property.maintenanceIncluded);

  if (
    typeof property.otherMonthlyCharge === "number" &&
    Number.isFinite(property.otherMonthlyCharge) &&
    property.otherMonthlyCharge > 0
  ) {
    items.push({
      key: "other",
      label: property.otherChargeLabel?.trim() || "Other recurring charges",
      status: "amount",
      amount: Math.round(property.otherMonthlyCharge),
    });
  }

  const estimatedMonthlyTotal = items.reduce(
    (sum, item) => sum + (item.status === "amount" && item.amount !== null ? item.amount : 0),
    0
  );
  const hasUnspecifiedCharges = items.some((item) => item.status === "not_specified");

  return {
    items,
    estimatedMonthlyTotal,
    hasUnspecifiedCharges,
    securityDeposit,
  };
}

export interface RankedRecommendation {
  property: Property;
  score: number;
  distanceKm: number | null;
  referenceLabel: string;
  reasons: string[];
}

/**
 * Deterministic rule-based recommendations (NOT AI).
 * Priority order: 1. Budget, 2. Room availability, 3. Distance, 4. Food, 5. WiFi, 6. AC preference.
 */
export function rankRecommendedProperties(
  properties: Property[],
  student: Student,
  colleges: CollegeLandmark[]
): RankedRecommendation[] {
  const college = student.collegeId ? colleges.find((c) => c.id === student.collegeId) : undefined;
  const minBudget = typeof student.budgetMin === "number" ? student.budgetMin : null;
  const maxBudget = typeof student.budgetMax === "number" ? student.budgetMax : null;
  const maxDist = typeof student.maxDistanceKm === "number" ? student.maxDistanceKm : null;

  const active = properties.filter(
    (p) => p.listingStatus !== "paused" && p.listingStatus !== "draft" && p.listingStatus !== "suspended"
  );

  const scored: RankedRecommendation[] = active.map((property) => {
    let score = 0;
    const reasons: string[] = [];

    if (student.gender && property.gender !== "Unisex" && property.gender !== student.gender) {
      return { property, score: -1, distanceKm: null, referenceLabel: "", reasons: [] };
    }

    const startingRent = getStartingRent(property);

    // 1. Budget (30 pts)
    if (maxBudget !== null || minBudget !== null) {
      const fitsMin = minBudget === null || startingRent >= minBudget;
      const fitsMax = maxBudget === null || startingRent <= maxBudget;
      if (fitsMin && fitsMax) {
        score += 30;
        reasons.push("Within budget");
      } else if (maxBudget !== null && startingRent <= maxBudget + 1500) {
        score += 12;
      }
    } else {
      score += 10;
    }

    // 2. Room & Availability (25 pts)
    const hasPreferredSharing = student.preferredSharing
      ? property.rooms.some((r) => r.sharing === student.preferredSharing && r.availableBeds > 0)
      : property.availability.availableBeds > 0;
    if (hasPreferredSharing) {
      score += 25;
      reasons.push(student.preferredSharing ? `${student.preferredSharing}-sharing available` : "Beds available");
    } else if (property.availability.availableBeds > 0) {
      score += 12;
    }

    // 3. Distance (20 pts)
    let distanceKm: number | null = null;
    let referenceLabel = "";
    if (college) {
      distanceKm = haversineKm(property.location.coordinates, college.coordinates);
      referenceLabel = college.shortName;
      if (maxDist !== null) {
        if (distanceKm <= maxDist) {
          score += 20;
          reasons.push(`Within ${maxDist} km of ${college.shortName}`);
        } else if (distanceKm <= maxDist + 2) {
          score += 8;
        }
      } else if (distanceKm <= 3) {
        score += 18;
        reasons.push(`Near ${college.shortName}`);
      } else if (distanceKm <= 6) {
        score += 10;
      }
    } else if (property.nearbyColleges[0]) {
      distanceKm = property.nearbyColleges[0].distanceKm;
      referenceLabel = property.nearbyColleges[0].shortName;
    }

    // 4. Food preference (10 pts) — respects explicit foodAvailable === false
    const hasFood =
      property.foodAvailable === true ||
      (property.foodAvailable == null && (property.facilities.includes("food") || property.foodIncluded));
    if (student.foodPreference === "required" || student.foodRequired === true) {
      if (hasFood) {
        score += 10;
        reasons.push("Food available");
      } else {
        score -= 5;
      }
    } else if (student.foodPreference === "flexible" && hasFood) {
      score += 4;
    }

    // Soft newcomer language match bonus (deterministic, no forced hiding)
    if (student.preferredLanguages && student.preferredLanguages.length > 0) {
      const spoken = property.languagesSpoken ?? [];
      if (student.preferredLanguages.some((l) => spoken.includes(l))) {
        score += 5;
        reasons.push("Preferred language spoken");
      }
    }

    // 5. WiFi preference (8 pts)
    const hasWifi = property.facilities.includes("wifi");
    if (student.wifiPreference === "required") {
      if (hasWifi) {
        score += 8;
        reasons.push("Wi-Fi");
      } else {
        score -= 4;
      }
    } else if (student.wifiPreference === "preferred" && hasWifi) {
      score += 5;
    }

    // 6. AC preference (7 pts)
    const hasAc = property.facilities.includes("ac") || property.rooms.some((r) => r.ac);
    if (student.acPreference === "required") {
      if (hasAc) {
        score += 7;
        reasons.push("AC");
      } else {
        score -= 3;
      }
    } else if (student.acPreference === "preferred" && hasAc) {
      score += 4;
    }

    // Trust tie-breaker (no fake score inflation)
    if (property.verificationStatus === "verified") {
      score += 5;
    }

    return { property, score, distanceKm, referenceLabel, reasons };
  });

  return scored
    .filter((item) => item.score >= 25)
    .sort((a, b) => b.score - a.score || (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
}
